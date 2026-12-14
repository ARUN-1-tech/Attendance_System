from django.test import TestCase
from rest_framework.test import APIClient
from accounts.models import User, Department, Class, Student, Staff


class DeanPrincipalHierarchyTestCase(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.dept_cse = Department.objects.create(name='CSE')
        self.dept_it = Department.objects.create(name='IT')
        self.dept_ece = Department.objects.create(name='ECE')

        self.class_cse = Class.objects.create(name='CSE-A', year=2, section='A', department=self.dept_cse)
        self.class_it = Class.objects.create(name='IT-A', year=2, section='A', department=self.dept_it)

        self.hod_cse = User.objects.create_user('hod_cse', 'hod_cse@ngp.in', 'pass123', role='hod', department=self.dept_cse)
        self.hod_it = User.objects.create_user('hod_it', 'hod_it@ngp.in', 'pass123', role='hod', department=self.dept_it)

        self.student_cse_user = User.objects.create_user('stu_cse', 'stu_cse@ngp.in', 'pass123', role='student', department=self.dept_cse)
        self.student_cse = Student.objects.create(user=self.student_cse_user, student_class=self.class_cse, reg_no='REG_CSE_1')

        self.student_it_user = User.objects.create_user('stu_it', 'stu_it@ngp.in', 'pass123', role='student', department=self.dept_it)
        self.student_it = Student.objects.create(user=self.student_it_user, student_class=self.class_it, reg_no='REG_IT_1')

    def test_default_principal_created_by_migration(self):
        principal = User.objects.filter(username='principal').first()
        self.assertIsNotNone(principal)
        self.assertEqual(principal.role, 'principal')
        self.assertTrue(principal.check_password('Principal@123'))

        res = self.client.post('/api/auth/login/', {'username': 'principal', 'password': 'Principal@123'}, format='json')
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data['user']['role'], 'principal')

    def test_principal_creates_deans_and_assigns_selective_hods(self):
        principal = User.objects.get(username='principal')
        self.client.force_authenticate(user=principal)

        # Principal creates Dean 1 with hod_cse
        res1 = self.client.post('/api/users/', {
            'username': 'dean1',
            'password': 'deanpass123',
            'role': 'dean',
            'first_name': 'Dean',
            'last_name': 'One',
            'managed_hods': [self.hod_cse.id],
        }, format='json')
        self.assertEqual(res1.status_code, 201)
        dean1_id = res1.data['id']
        self.assertEqual(res1.data['managed_hods'], [self.hod_cse.id])

        # Principal creates Dean 2 with hod_it
        res2 = self.client.post('/api/users/', {
            'username': 'dean2',
            'password': 'deanpass123',
            'role': 'dean',
            'managed_hods': [self.hod_it.id],
        }, format='json')
        self.assertEqual(res2.status_code, 201)

        # Principal reassigns hod_it to Dean 1
        res_assign = self.client.post(f'/api/users/{dean1_id}/assign_hods/', {
            'hod_ids': [self.hod_cse.id, self.hod_it.id]
        }, format='json')
        self.assertEqual(res_assign.status_code, 200)
        self.assertEqual(set(res_assign.data['managed_hods']), {self.hod_cse.id, self.hod_it.id})

    def test_dean_adds_hod_under_department_and_selective_isolation(self):
        dean1 = User.objects.create_user('dean_a', 'deana@ngp.in', 'pass123', role='dean')
        dean1.managed_hods.add(self.hod_cse)

        self.client.force_authenticate(user=dean1)

        # Dean A adds a new HOD under ECE -> automatically linked to dean1
        res = self.client.post('/api/users/', {
            'username': 'hod_ece',
            'password': 'hodpass123',
            'role': 'hod',
            'department': self.dept_ece.id,
            'first_name': 'ECE',
            'last_name': 'HOD',
        }, format='json')
        self.assertEqual(res.status_code, 201)
        new_hod_id = res.data['id']
        self.assertTrue(dean1.managed_hods.filter(id=new_hod_id).exists())

        # Dean A can reset password for their own managed HOD
        res_pw = self.client.post(f'/api/users/{new_hod_id}/change_password/', {'new_password': 'newpass123'}, format='json')
        self.assertEqual(res_pw.status_code, 200)

        # Dean A CANNOT edit or delete Dean B's HOD (hod_it)
        res_edit_other = self.client.patch(f'/api/users/{self.hod_it.id}/', {'first_name': 'Hacked'}, format='json')
        self.assertIn(res_edit_other.status_code, [403, 404])

        res_del_other = self.client.delete(f'/api/users/{self.hod_it.id}/')
        self.assertIn(res_del_other.status_code, [403, 404])

        # Dean A dashboard stats only include CSE + ECE (1 student), NOT IT
        res_stats = self.client.get('/api/hod/dashboard-stats/')
        self.assertEqual(res_stats.status_code, 200)
        self.assertEqual(res_stats.data['total_students'], 1)

        # Dean A morning attendance only shows CSE class, not IT class
        res_morning = self.client.get('/api/hod/morning-attendance/')
        self.assertEqual(res_morning.status_code, 200)
        class_ids = [c['class_id'] for c in res_morning.data]
        self.assertIn(self.class_cse.id, class_ids)
        self.assertNotIn(self.class_it.id, class_ids)

    def test_principal_monitors_all_departments_and_classes(self):
        principal = User.objects.get(username='principal')
        self.client.force_authenticate(user=principal)

        res_stats = self.client.get('/api/hod/dashboard-stats/')
        self.assertEqual(res_stats.status_code, 200)
        self.assertEqual(res_stats.data['total_students'], 2)
        self.assertEqual(res_stats.data['total_departments'], 3)
        self.assertEqual(len(res_stats.data['department_stats']), 3)

        # Filter morning attendance by IT department
        res_it = self.client.get(f'/api/hod/morning-attendance/?department_id={self.dept_it.id}')
        self.assertEqual(res_it.status_code, 200)
        self.assertEqual(len(res_it.data), 1)
        self.assertEqual(res_it.data[0]['class_id'], self.class_it.id)

        # View live grid for a class
        res_grid = self.client.get(f'/api/hod/morning-attendance/?class_id={self.class_cse.id}')
        self.assertEqual(res_grid.status_code, 200)
        self.assertEqual(res_grid.data['class_dept'], 'CSE')

    def test_security_prevents_role_escalation_and_unauthorized_creation(self):
        # Student cannot escalate own role via PATCH
        self.client.force_authenticate(user=self.student_cse_user)
        self.client.patch(f'/api/users/{self.student_cse_user.id}/', {'role': 'principal', 'first_name': 'Updated'}, format='json')
        self.student_cse_user.refresh_from_db()
        self.assertEqual(self.student_cse_user.role, 'student')
        self.assertEqual(self.student_cse_user.first_name, 'Updated')

        # Student cannot create a Dean or Department
        res_dean = self.client.post('/api/users/', {'username': 'bad_dean', 'password': '123', 'role': 'dean'}, format='json')
        self.assertEqual(res_dean.status_code, 403)
        res_dept = self.client.post('/api/departments/', {'name': 'Fake Dept'}, format='json')
        self.assertEqual(res_dept.status_code, 403)

        # Dean cannot create another Dean or Principal
        dean = User.objects.create_user('dean_sec', 'deansec@ngp.in', 'pass123', role='dean')
        self.client.force_authenticate(user=dean)
        res_create_dean = self.client.post('/api/users/', {'username': 'dean2', 'password': '123', 'role': 'dean'}, format='json')
        self.assertEqual(res_create_dean.status_code, 403)
        res_create_prin = self.client.post('/api/users/', {'username': 'prin2', 'password': '123', 'role': 'principal'}, format='json')
        self.assertEqual(res_create_prin.status_code, 403)

    def test_system_reset_requires_principal_and_password_and_preserves_users(self):
        import datetime
        from accounts.models import Subject
        from timetable.models import Schedule
        from attendance.models import Attendance, OTP, PeriodLock
        from leave.models import Leave

        subj = Subject.objects.create(name='Algorithms', code='CS101', department=self.dept_cse, student_class=self.class_cse)
        sched = Schedule.objects.create(
            day='Monday', period=1, subject=subj, student_class=self.class_cse,
            start_time=datetime.time(9, 0), end_time=datetime.time(9, 50)
        )
        Attendance.objects.create(student=self.student_cse, schedule=sched, date=datetime.date.today(), status='Present')
        OTP.objects.create(code='123456', schedule=sched, creator=self.hod_cse)
        PeriodLock.objects.create(student_class=self.class_cse, subject=subj, date=datetime.date.today(), period=1, staff=self.hod_cse)
        Leave.objects.create(student=self.student_cse, date=datetime.date.today(), leave_type='Leave', reason='Fever')

        # Non-principal (Dean / HOD / Student) gets 403
        self.client.force_authenticate(user=self.hod_cse)
        res_hod = self.client.post('/api/system/reset/', {'password': 'pass123', 'confirmation': 'RESET'}, format='json')
        self.assertEqual(res_hod.status_code, 403)

        # Principal with wrong password gets 403
        principal = User.objects.get(username='principal')
        self.client.force_authenticate(user=principal)
        res_bad_pw = self.client.post('/api/system/reset/', {'password': 'wrong', 'confirmation': 'RESET'}, format='json')
        self.assertEqual(res_bad_pw.status_code, 403)
        self.assertEqual(Attendance.objects.count(), 1)

        # Principal with wrong confirmation gets 400
        res_bad_conf = self.client.post('/api/system/reset/', {'password': 'Principal@123', 'confirmation': 'NO'}, format='json')
        self.assertEqual(res_bad_conf.status_code, 400)

        # Principal with valid password and RESET deletes operational data, preserves users/depts/classes
        user_count_before = User.objects.count()
        dept_count_before = Department.objects.count()
        class_count_before = Class.objects.count()

        res_ok = self.client.post('/api/system/reset/', {'password': 'Principal@123', 'confirmation': 'RESET'}, format='json')
        self.assertEqual(res_ok.status_code, 200)
        self.assertEqual(Attendance.objects.count(), 0)
        self.assertEqual(OTP.objects.count(), 0)
        self.assertEqual(PeriodLock.objects.count(), 0)
        self.assertEqual(Leave.objects.count(), 0)
        self.assertEqual(Schedule.objects.count(), 0)
        self.assertEqual(Subject.objects.count(), 0)

        self.assertEqual(User.objects.count(), user_count_before)
        self.assertEqual(Department.objects.count(), dept_count_before)
        self.assertEqual(Class.objects.count(), class_count_before)
