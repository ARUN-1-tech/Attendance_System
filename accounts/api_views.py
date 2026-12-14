from rest_framework import viewsets, status, permissions
from rest_framework.decorators import api_view, permission_classes, action
from rest_framework.response import Response
from django.shortcuts import get_object_or_404
from django.contrib.auth import authenticate, login, logout, update_session_auth_hash
from django.db.models import Q
from .models import User, Department, Class, Subject, Student, Staff
from django.views.decorators.csrf import ensure_csrf_cookie
from django.middleware.csrf import get_token
from .serializers import (
    UserSerializer, DepartmentSerializer, ClassSerializer, 
    SubjectSerializer, StudentSerializer, StaffSerializer
)

def enrich_user_data(user, data):
    from accounts.utils import has_active_otp
    if user.role == 'student':
        data['hide_logout'] = has_active_otp(user)
    elif user.role in ['staff', 'hod', 'dean']:
        from attendance.models import OTP
        from django.utils import timezone
        from datetime import timedelta
        three_minutes_ago = timezone.now() - timedelta(minutes=3)
        active_otps = OTP.objects.filter(
            creator=user,
            is_active=True,
            created_at__gte=three_minutes_ago
        ).order_by('-created_at')
        if active_otps.exists():
            first_otp = active_otps.first()
            related_otps = active_otps.filter(code=first_otp.code)
            data['active_otp_session'] = {
                'otp_id': first_otp.id,
                'otp_ids': [o.id for o in related_otps],
                'code': first_otp.code,
                'periods': [o.schedule.period for o in related_otps]
            }
        else:
            data['active_otp_session'] = None
    return data

@ensure_csrf_cookie
@api_view(['POST'])
@permission_classes([permissions.AllowAny])
def api_login(request):
    username = request.data.get('username')
    password = request.data.get('password')

    is_reg_no_login = False

    try:
        student = Student.objects.get(reg_no=username)
        username = student.user.username
        is_reg_no_login = True
    except Student.DoesNotExist:
        pass

    if (
        not is_reg_no_login
        and User.objects.filter(username=username, role='student').exists()
    ):
        return Response(
            {'detail': 'Students must log in only with registration number.'},
            status=status.HTTP_400_BAD_REQUEST
        )

    user = authenticate(request, username=username, password=password)

    if user is not None:
        login(request, user)
        if not request.session.session_key:
            request.session.save()
        session_key = request.session.session_key

        # Generate CSRF token and attach cookie
        get_token(request)

        serializer = UserSerializer(user)
        user_data = serializer.data

        if user.role == 'student' and hasattr(user, 'student'):
            user_data['student_details'] = StudentSerializer(user.student).data

        elif user.role in ['staff', 'hod', 'dean'] and hasattr(user, 'staff'):
            user_data['staff_details'] = StaffSerializer(user.staff).data

        user_data = enrich_user_data(user, user_data)

        response = Response({
            'detail': 'Logged in successfully',
            'token': session_key,
            'session_key': session_key,
            'user': user_data
        })

        return response

    return Response(
        {'detail': 'Invalid credentials'},
        status=status.HTTP_400_BAD_REQUEST
    )

@api_view(['POST', 'GET'])
@permission_classes([permissions.AllowAny])
def api_logout(request):
    if request.user.is_authenticated:
        from accounts.utils import has_active_otp
        if has_active_otp(request.user):
            return Response(
                {'detail': 'You cannot log out while an active OTP session is running for your class.'},
                status=status.HTTP_400_BAD_REQUEST
            )
        logout(request)
    return Response({'detail': 'Logged out successfully'})

@api_view(['GET'])
@permission_classes([permissions.IsAuthenticated])
def api_me(request):
    user = request.user
    serializer = UserSerializer(user)
    
    # Enrich with additional profile information depending on the role
    data = serializer.data
    if user.role == 'student' and hasattr(user, 'student'):
        student = user.student
        data['student_details'] = StudentSerializer(student).data
    elif user.role in ['staff', 'hod', 'dean'] and hasattr(user, 'staff'):
        staff = user.staff
        data['staff_details'] = StaffSerializer(staff).data
        
    data = enrich_user_data(user, data)
    return Response(data)

class DepartmentViewSet(viewsets.ModelViewSet):
    queryset = Department.objects.all()
    serializer_class = DepartmentSerializer
    permission_classes = [permissions.IsAuthenticated]

    def _check_admin_or_principal(self, request):
        if request.user.role not in ['principal', 'admin'] and not request.user.is_superuser:
            from rest_framework.exceptions import PermissionDenied
            raise PermissionDenied('Only Principal or Admin can modify departments.')

    def perform_create(self, serializer):
        self._check_admin_or_principal(self.request)
        serializer.save()

    def perform_update(self, serializer):
        self._check_admin_or_principal(self.request)
        serializer.save()

    def perform_destroy(self, instance):
        self._check_admin_or_principal(self.request)
        instance.delete()

class ClassViewSet(viewsets.ModelViewSet):
    queryset = Class.objects.all()
    serializer_class = ClassSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        queryset = Class.objects.all().select_related('department', 'tutor1', 'tutor2', 'tutor3', 'advisor')
        managed = self.request.user.get_managed_department_ids()
        if managed is not None:
            queryset = queryset.filter(department_id__in=managed)
        dept_id = self.request.query_params.get('department')
        if dept_id:
            queryset = queryset.filter(department_id=dept_id)
        return queryset

    def perform_create(self, serializer):
        user = self.request.user
        from rest_framework.exceptions import PermissionDenied
        if user.role not in ['hod', 'dean', 'principal', 'admin'] and not user.is_superuser:
            raise PermissionDenied('Only HOD, Dean, Principal, or Admin can create classes.')
        if user.role == 'hod' and user.department:
            serializer.save(department=user.department)
        else:
            dept = serializer.validated_data.get('department') or user.department
            if not dept or not user.can_manage_department(dept.id):
                raise PermissionDenied('Not authorized to create a class in this department.')
            serializer.save(department=dept)

    def perform_update(self, serializer):
        user = self.request.user
        instance = self.get_object()
        from rest_framework.exceptions import PermissionDenied
        if user.role not in ['hod', 'dean', 'principal', 'admin'] and not user.is_superuser:
            raise PermissionDenied('Not authorized to update classes.')
        if not user.can_manage_department(instance.department_id):
            raise PermissionDenied('Not authorized to update classes in this department.')
        serializer.save()

    def perform_destroy(self, instance):
        user = self.request.user
        from rest_framework.exceptions import PermissionDenied
        if user.role not in ['hod', 'dean', 'principal', 'admin'] and not user.is_superuser:
            raise PermissionDenied('Not authorized to delete classes.')
        if not user.can_manage_department(instance.department_id):
            raise PermissionDenied('Not authorized to delete classes in this department.')
        instance.delete()

class SubjectViewSet(viewsets.ModelViewSet):
    queryset = Subject.objects.all()
    serializer_class = SubjectSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        queryset = Subject.objects.all().select_related('student_class', 'department', 'staff')
        
        my_subjects = self.request.query_params.get('my_subjects') or self.request.query_params.get('assigned_to_me')
        if my_subjects == 'true':
            return queryset.filter(staff=self.request.user)

        staff_id = self.request.query_params.get('staff_id')
        if staff_id:
            queryset = queryset.filter(staff_id=staff_id)

        class_id = self.request.query_params.get('class_id')
        if class_id:
            from django.db.models import Q
            queryset = queryset.filter(
                Q(student_class_id=class_id) |
                Q(accepted_classes__id=class_id, subject_type='OPEN_ELECTIVE')
            ).distinct()
        else:
            dept_id = self.request.query_params.get('department')
            if dept_id:
                queryset = queryset.filter(department_id=dept_id)
            managed = self.request.user.get_managed_department_ids()
            if managed is not None and self.request.user.role in ['staff', 'hod', 'dean']:
                queryset = queryset.filter(department_id__in=managed)
        return queryset

    def perform_create(self, serializer):
        user = self.request.user
        if user.role == 'staff' and hasattr(user, 'staff') and user.staff.staff_type == 'Advisor':
            from accounts.models import Class
            advised_class = Class.objects.filter(advisor=user).first()
            if advised_class:
                subj = serializer.save(
                    student_class=advised_class,
                    department=user.department,
                    year=advised_class.year
                )
                if subj.subject_type == 'OPEN_ELECTIVE':
                    subj.accepted_classes.add(advised_class)
                elif subj.subject_type == 'PROFESSIONAL_ELECTIVE':
                    subj.elective_students.set(advised_class.get_students())
                return
        if user.role == 'hod' and user.department:
            subj = serializer.save(department=user.department)
        elif user.role == 'dean':
            dept = serializer.validated_data.get('department') or (serializer.validated_data.get('student_class').department if serializer.validated_data.get('student_class') else user.department)
            subj = serializer.save(department=dept)
        else:
            subj = serializer.save()
        if subj.subject_type == 'PROFESSIONAL_ELECTIVE' and subj.student_class:
            subj.elective_students.set(subj.student_class.get_students())

    def perform_update(self, serializer):
        user = self.request.user
        subject = self.get_object()
        if user.role == 'staff':
            is_advisor_creator = subject.student_class and (subject.student_class.advisor == user)
            is_assigned_staff = (subject.staff == user)
            if not (is_advisor_creator or is_assigned_staff):
                from rest_framework.exceptions import PermissionDenied
                raise PermissionDenied('Only the creator advisor or assigned staff of this subject (or HOD/Admin) can edit it.')
        serializer.save()

    def perform_destroy(self, instance):
        user = self.request.user
        if user.role == 'staff':
            is_creator = instance.student_class and (instance.student_class.advisor == user)
            if not is_creator:
                from rest_framework.exceptions import PermissionDenied
                raise PermissionDenied('Only the creator advisor of this subject (or HOD/Admin) can delete it.')
        instance.delete()

    @action(detail=False, methods=['get'], url_path='available-open-electives')
    def available_open_electives(self, request):
        user = request.user
        if user.role not in ['staff', 'hod', 'dean', 'principal', 'admin']:
            return Response({'detail': 'Permission denied.'}, status=status.HTTP_403_FORBIDDEN)

        from accounts.models import Class, Subject
        advised_class = None
        if user.role == 'staff':
            advised_class = Class.objects.filter(advisor=user).first()

        class_id = request.query_params.get('class_id')
        if class_id:
            target_class = Class.objects.filter(id=class_id).first()
        else:
            target_class = advised_class

        if not target_class:
            return Response([], status=status.HTTP_200_OK)

        # Get all OPEN_ELECTIVE subjects offered for target_class.year that are neither accepted nor rejected by target_class
        subjects = Subject.objects.filter(
            subject_type='OPEN_ELECTIVE',
            year=target_class.year
        ).exclude(
            accepted_classes=target_class
        ).exclude(
            rejected_classes=target_class
        ).select_related('student_class', 'department', 'student_class__advisor').prefetch_related('accepted_classes', 'rejected_classes', 'elective_students')

        data = []
        for sub in subjects:
            is_accepted = target_class in sub.accepted_classes.all()
            class_enrolled_count = sub.elective_students.filter(student_class=target_class).count()
            total_enrolled_count = sub.elective_students.count()
            creator_advisor_id = sub.student_class.advisor_id if sub.student_class else None
            is_creator_advisor = (creator_advisor_id == user.id) or (user.role in ['hod', 'dean', 'principal', 'admin'])
            
            data.append({
                'id': sub.id,
                'name': sub.name,
                'code': sub.code,
                'year': sub.year,
                'subject_type': sub.subject_type,
                'department_name': sub.department.name if sub.department else '',
                'offered_by_class': str(sub.student_class) if sub.student_class else 'All',
                'student_class': sub.student_class_id,
                'creator_advisor_id': creator_advisor_id,
                'is_creator_advisor': is_creator_advisor,
                'is_accepted': is_accepted,
                'class_enrolled_count': class_enrolled_count,
                'total_enrolled_count': total_enrolled_count
            })

        return Response(data)

    @action(detail=True, methods=['post'], url_path='toggle-acceptance')
    def toggle_acceptance(self, request, pk=None):
        subject = self.get_object()
        user = request.user
        if user.role not in ['staff', 'hod', 'dean', 'principal', 'admin']:
            return Response({'detail': 'Permission denied.'}, status=status.HTTP_403_FORBIDDEN)

        from accounts.models import Class
        class_id = request.data.get('class_id')
        if class_id:
            target_class = Class.objects.filter(id=class_id).first()
        else:
            target_class = Class.objects.filter(advisor=user).first()

        if not target_class:
            return Response({'detail': 'No class found.'}, status=status.HTTP_400_BAD_REQUEST)

        accept = request.data.get('accept', True)
        from_configured = request.data.get('from_configured', False)

        if accept:
            subject.accepted_classes.add(target_class)
            subject.rejected_classes.remove(target_class)
            detail_msg = f'Open elective accepted for {target_class.name}.'
        else:
            subject.accepted_classes.remove(target_class)
            if from_configured:
                # Removing/rejecting from Configured Subjects resets it back to Available list
                subject.rejected_classes.remove(target_class)
                detail_msg = f'Open elective unaccepted for {target_class.name}.'
            else:
                # Rejecting directly from Available Open Electives marks it as rejected so it vanishes
                subject.rejected_classes.add(target_class)
                detail_msg = f'Open elective rejected for {target_class.name}.'

            # Remove all students of target_class from elective_students
            class_students = target_class.get_students()
            subject.elective_students.remove(*class_students)

        return Response({
            'detail': detail_msg,
            'is_accepted': target_class in subject.accepted_classes.all(),
            'is_rejected': target_class in subject.rejected_classes.all()
        })

    @action(detail=True, methods=['get', 'post'], url_path='enrolled-students')
    def enrolled_students(self, request, pk=None):
        subject = self.get_object()
        user = request.user

        if user.role not in ['staff', 'hod', 'admin']:
            return Response({'detail': 'Permission denied.'}, status=status.HTTP_403_FORBIDDEN)

        from accounts.models import Class, Student
        class_id = request.query_params.get('class_id')
        if class_id:
            target_class = Class.objects.filter(id=class_id).first()
        else:
            target_class = subject.student_class
            if (not target_class or user.role == 'staff') and user.role == 'staff':
                advised_class = Class.objects.filter(advisor=user).first()
                if advised_class:
                    target_class = advised_class

        if not target_class:
            return Response({'detail': 'Class not found for this subject.'}, status=status.HTTP_400_BAD_REQUEST)

        all_class_students = target_class.get_students().select_related('user').order_by('reg_no', 'user__username')
        currently_enrolled_ids = set(subject.elective_students.values_list('pk', flat=True))

        if request.method == 'GET':
            students_data = [
                {
                    'id': student.pk,
                    'reg_no': student.reg_no or student.roll_no or student.user.username,
                    'name': f"{student.user.first_name} {student.user.last_name}".strip() or student.user.username,
                    'class_name': str(student.student_class),
                    'enrolled': student.pk in currently_enrolled_ids
                }
                for student in all_class_students
            ]
            return Response({
                'subject_id': subject.id,
                'subject_name': subject.name,
                'subject_code': subject.code,
                'subject_type': subject.subject_type,
                'class_name': target_class.name,
                'students': students_data
            })

        elif request.method == 'POST':
            student_ids = request.data.get('student_ids', [])
            if not isinstance(student_ids, list):
                return Response({'detail': 'student_ids must be a list of student primary keys.'}, status=status.HTTP_400_BAD_REQUEST)

            # Class-scoped update so we don't clear students from other classes!
            students_to_enrol = Student.objects.filter(pk__in=student_ids, student_class=target_class)
            students_to_remove = Student.objects.filter(student_class=target_class).exclude(pk__in=student_ids)

            subject.elective_students.add(*students_to_enrol)
            if students_to_remove.exists():
                subject.elective_students.remove(*students_to_remove)

            return Response({
                'detail': f'Successfully updated enrolled students for {subject.name}.',
                'enrolled_count': subject.elective_students.count()
            })

    @action(detail=False, methods=['POST'], url_path='bulk-import')
    def bulk_import(self, request):
        user = request.user
        is_advisor = user.role == 'staff' and hasattr(user, 'staff') and user.staff.staff_type == 'Advisor'
        if not is_advisor:
            return Response({'detail': 'Only Advisors can perform bulk addition of subjects.'}, status=status.HTTP_403_FORBIDDEN)
            
        from accounts.models import Class
        advised_class = Class.objects.filter(advisor=user).first()
        if not advised_class:
            return Response({'detail': 'You are not assigned as an advisor to any class.'}, status=status.HTTP_400_BAD_REQUEST)
            
        file_obj = request.FILES.get('file')
        if not file_obj:
            return Response({'detail': 'No file uploaded.'}, status=status.HTTP_400_BAD_REQUEST)
            
        filename = file_obj.name.lower()
        if not (filename.endswith('.csv') or filename.endswith('.xlsx') or filename.endswith('.xls')):
            return Response({'detail': 'Please upload a CSV (.csv) or Excel (.xlsx, .xls) file.'}, status=status.HTTP_400_BAD_REQUEST)
            
        import csv
        import io
        from django.db import transaction
        
        rows_data = []
        if filename.endswith('.csv'):
            encodings = ['utf-8', 'utf-8-sig', 'latin-1']
            decode_error = None
            for enc in encodings:
                try:
                    file_obj.seek(0)
                    decoded = io.TextIOWrapper(file_obj.file, encoding=enc)
                    reader = csv.reader(decoded)
                    rows_data = list(reader)
                    break
                except Exception as e:
                    decode_error = e
                    continue
            else:
                return Response({'detail': f'Error reading CSV file: {str(decode_error)}'}, status=status.HTTP_400_BAD_REQUEST)
        else:
            try:
                import openpyxl
                file_obj.seek(0)
                wb = openpyxl.load_workbook(file_obj, data_only=True)
                sheet = wb.active
                rows_data = [list(row) for row in sheet.iter_rows(values_only=True)]
            except Exception as e:
                return Response({'detail': f'Error reading Excel file: {str(e)}'}, status=status.HTTP_400_BAD_REQUEST)
                
        if not rows_data:
            return Response({'detail': 'File is empty.'}, status=status.HTTP_400_BAD_REQUEST)
            
        first_row = [str(x).strip().lower() for x in rows_data[0] if x is not None]
        start_idx = 0
        if first_row and ('code' in first_row[0] or 'subject' in first_row[0] or 'name' in first_row[0] or (len(first_row) > 1 and 'name' in first_row[1])):
            start_idx = 1
            
        created_count = 0
        updated_count = 0
        errors = []
        
        try:
            with transaction.atomic():
                for idx in range(start_idx, len(rows_data)):
                    row = rows_data[idx]
                    if not row or all(val is None or str(val).strip() == '' for val in row):
                        continue
                    
                    code = str(row[0]).strip() if len(row) > 0 and row[0] is not None else ''
                    name = str(row[1]).strip() if len(row) > 1 and row[1] is not None else ''
                    
                    if not code or not name:
                        errors.append(f"Row {idx + 1}: Missing code or name.")
                        continue
                        
                    obj, created = Subject.objects.update_or_create(
                        code=code,
                        student_class=advised_class,
                        defaults={
                            'name': name,
                            'department': advised_class.department
                        }
                    )
                    if created:
                        created_count += 1
                    else:
                        updated_count += 1
                        
            return Response({
                'success': True,
                'created': created_count,
                'updated': updated_count,
                'errors': errors,
                'detail': f'Successfully imported {created_count} subjects (updated {updated_count}).'
            })
        except Exception as e:
            return Response({'detail': f'Error during import: {str(e)}'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

class UserViewSet(viewsets.ModelViewSet):
    queryset = User.objects.all()
    serializer_class = UserSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        queryset = User.objects.all().select_related('department').prefetch_related('managed_hods', 'managing_deans')

        if user.role in ['principal', 'admin'] or user.is_superuser:
            pass
        elif user.role == 'dean':
            managed_depts = user.get_managed_department_ids()
            managed_hod_ids = list(user.managed_hods.values_list('id', flat=True))
            queryset = queryset.filter(
                Q(id=user.id) |
                Q(id__in=managed_hod_ids) |
                Q(department_id__in=managed_depts, role__in=['staff', 'student', 'hod'])
            ).distinct()
        elif user.role == 'hod':
            if user.department_id:
                queryset = queryset.filter(Q(department=user.department) | Q(id=user.id)).distinct()
            else:
                queryset = queryset.filter(id=user.id)
        elif user.role == 'staff':
            if user.department_id:
                queryset = queryset.filter(Q(id=user.id) | Q(department=user.department, role='staff')).distinct()
            else:
                queryset = queryset.filter(id=user.id)
        else:
            queryset = queryset.filter(id=user.id)

        role = self.request.query_params.get('role')
        if role:
            queryset = queryset.filter(role=role)
        dept_id = self.request.query_params.get('department')
        if dept_id:
            queryset = queryset.filter(department_id=dept_id)
        if self.request.query_params.get('managed_only') == 'true' and user.role == 'dean':
            queryset = queryset.filter(id__in=user.managed_hods.values_list('id', flat=True))
        return queryset.order_by('first_name', 'username')

    def create(self, request, *args, **kwargs):
        creator = request.user
        target_role = request.data.get('role', 'student')

        if creator.role in ['principal', 'admin'] or creator.is_superuser:
            if target_role in ['admin', 'principal'] and not creator.is_superuser:
                return Response({'detail': 'Only superusers can create Admin or Principal accounts.'}, status=status.HTTP_403_FORBIDDEN)
            if target_role == 'hod' and not request.data.get('department'):
                return Response({'detail': 'Department is required when creating an HOD.'}, status=status.HTTP_400_BAD_REQUEST)
        elif creator.role == 'dean':
            if target_role not in ['hod', 'staff', 'student']:
                return Response({'detail': 'Deans can only create HOD, Staff, or Student accounts.'}, status=status.HTTP_403_FORBIDDEN)
            dept_id = request.data.get('department')
            if target_role == 'hod':
                if not dept_id:
                    return Response({'detail': 'Department is required when creating an HOD.'}, status=status.HTTP_400_BAD_REQUEST)
            elif dept_id and not creator.can_manage_department(int(dept_id)):
                return Response({'detail': 'Not authorized to create users in this department.'}, status=status.HTTP_403_FORBIDDEN)
        elif creator.role == 'hod':
            if target_role not in ['staff', 'student']:
                return Response({'detail': 'HODs can only create Staff or Student accounts.'}, status=status.HTTP_403_FORBIDDEN)
        else:
            return Response({'detail': 'Not authorized to create users.'}, status=status.HTTP_403_FORBIDDEN)

        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        new_user = serializer.save()

        # If a Dean creates an HOD, automatically link the HOD under this Dean
        if creator.role == 'dean' and new_user.role == 'hod':
            creator.managed_hods.add(new_user)

        # Optionally allow Principal/Admin to link managing_dean_id when creating an HOD
        if creator.role in ['principal', 'admin'] or creator.is_superuser:
            managing_dean_id = request.data.get('managing_dean_id')
            if managing_dean_id and new_user.role == 'hod':
                dean_user = User.objects.filter(id=managing_dean_id, role='dean').first()
                if dean_user:
                    dean_user.managed_hods.add(new_user)

        headers = self.get_success_headers(serializer.data)
        return Response(self.get_serializer(new_user).data, status=status.HTTP_201_CREATED, headers=headers)

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop('partial', False)
        actor = request.user
        target = self.get_object()
        data = request.data.copy() if hasattr(request.data, 'copy') else dict(request.data)

        if actor == target:
            # Prevent privilege escalation on self-update
            for protected_field in ['role', 'is_superuser', 'is_staff', 'managed_hods']:
                data.pop(protected_field, None)
        elif actor.role in ['principal', 'admin'] or actor.is_superuser:
            new_role = data.get('role')
            if new_role in ['admin', 'principal'] and not actor.is_superuser:
                return Response({'detail': 'Only superusers can assign Admin or Principal roles.'}, status=status.HTTP_403_FORBIDDEN)
        elif actor.role == 'dean':
            is_managed_hod = (target.role == 'hod' and actor.managed_hods.filter(id=target.id).exists())
            is_managed_dept_user = (target.role in ['staff', 'student'] and actor.can_manage_department(target.department_id))
            if not (is_managed_hod or is_managed_dept_user):
                return Response({'detail': 'You can only edit HODs you control or users in your managed departments.'}, status=status.HTTP_403_FORBIDDEN)
            if data.get('role') and data.get('role') != target.role:
                return Response({'detail': 'Deans cannot change user roles.'}, status=status.HTTP_403_FORBIDDEN)
            data.pop('is_superuser', None)
            data.pop('is_staff', None)
        elif actor.role == 'hod':
            if target.role not in ['staff', 'student'] or target.department_id != actor.department_id:
                return Response({'detail': 'HODs can only edit Staff or Students in their own department.'}, status=status.HTTP_403_FORBIDDEN)
            data.pop('role', None)
            data.pop('is_superuser', None)
            data.pop('is_staff', None)
        else:
            return Response({'detail': 'Not authorized to update this user.'}, status=status.HTTP_403_FORBIDDEN)

        serializer = self.get_serializer(target, data=data, partial=partial)
        serializer.is_valid(raise_exception=True)
        self.perform_update(serializer)
        return Response(serializer.data)

    def destroy(self, request, *args, **kwargs):
        actor = request.user
        target = self.get_object()
        if actor == target:
            return Response({'detail': 'You cannot delete your own account.'}, status=status.HTTP_400_BAD_REQUEST)

        if actor.role in ['principal', 'admin'] or actor.is_superuser:
            if target.role in ['admin', 'principal'] and not actor.is_superuser:
                return Response({'detail': 'Only superusers can delete Admin or Principal accounts.'}, status=status.HTTP_403_FORBIDDEN)
        elif actor.role == 'dean':
            is_managed_hod = (target.role == 'hod' and actor.managed_hods.filter(id=target.id).exists())
            is_managed_dept_user = (target.role in ['staff', 'student'] and actor.can_manage_department(target.department_id))
            if not (is_managed_hod or is_managed_dept_user):
                return Response({'detail': 'You can only delete HODs you control or users in your managed departments.'}, status=status.HTTP_403_FORBIDDEN)
        elif actor.role == 'hod':
            if target.role not in ['staff', 'student'] or target.department_id != actor.department_id:
                return Response({'detail': 'HODs can only delete Staff or Students in their own department.'}, status=status.HTTP_403_FORBIDDEN)
        else:
            return Response({'detail': 'Not authorized to delete users.'}, status=status.HTTP_403_FORBIDDEN)

        return super().destroy(request, *args, **kwargs)

    @action(detail=True, methods=['post'], url_path='assign_hods')
    def assign_hods(self, request, pk=None):
        if request.user.role not in ['principal', 'admin'] and not request.user.is_superuser:
            return Response({'detail': 'Only Principal or Admin can assign HODs to a Dean.'}, status=status.HTTP_403_FORBIDDEN)
        dean_user = self.get_object()
        if dean_user.role != 'dean':
            return Response({'detail': 'Target user is not a Dean.'}, status=status.HTTP_400_BAD_REQUEST)
        hod_ids = request.data.get('hod_ids', [])
        if not isinstance(hod_ids, list):
            return Response({'detail': 'hod_ids must be a list.'}, status=status.HTTP_400_BAD_REQUEST)
        hods = User.objects.filter(id__in=hod_ids, role='hod')
        dean_user.managed_hods.set(hods)
        return Response(self.get_serializer(dean_user).data, status=status.HTTP_200_OK)

    @action(detail=True, methods=['post'], url_path='change_password')
    def change_password(self, request, pk=None):
        user = get_object_or_404(User, pk=pk)
        actor = request.user
        is_dean_of_hod = (actor.role == 'dean' and user.role == 'hod' and actor.managed_hods.filter(id=user.id).exists())
        is_principal_or_admin = (actor.role in ['principal', 'admin'] or actor.is_superuser) and (user.role not in ['admin', 'principal'] or actor.is_superuser or actor == user)

        if actor != user and not is_principal_or_admin and not is_dean_of_hod:
            return Response({'detail': 'You do not have permission to change this user\'s password.'}, status=status.HTTP_403_FORBIDDEN)

        current_password = request.data.get('current_password')
        new_password = request.data.get('new_password')

        if not new_password:
            return Response({'detail': 'New password is required.'}, status=status.HTTP_400_BAD_REQUEST)

        # Check current password only when user is changing their own password
        if actor == user:
            if not current_password:
                return Response({'detail': 'Current password is required.'}, status=status.HTTP_400_BAD_REQUEST)
            if not user.check_password(current_password):
                return Response({'detail': 'Incorrect current password.'}, status=status.HTTP_400_BAD_REQUEST)

        user.set_password(new_password)
        user.save()
        update_session_auth_hash(request, user)
        return Response({'detail': 'Password updated successfully.'}, status=status.HTTP_200_OK)

class StudentViewSet(viewsets.ModelViewSet):
    queryset = Student.objects.all()
    serializer_class = StudentSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        queryset = Student.objects.all().select_related('user', 'student_class', 'student_class__department', 'tutor', 'advisor')
        managed = self.request.user.get_managed_department_ids()
        if managed is not None:
            queryset = queryset.filter(user__department_id__in=managed)
        dept_id = self.request.query_params.get('department')
        if dept_id:
            queryset = queryset.filter(user__department_id=dept_id)
        return queryset.order_by('reg_no', 'user__username')

    def create(self, request, *args, **kwargs):
        user = request.user
        is_advisor = (user.role == 'staff' and hasattr(user, 'staff') and user.staff.staff_type == 'Advisor')
        if user.role not in ['hod', 'dean', 'principal', 'admin'] and not is_advisor:
            return Response({'detail': 'Only Advisors, HODs, Deans, and Principals can create students.'}, status=status.HTTP_403_FORBIDDEN)
        return super().create(request, *args, **kwargs)

    def perform_create(self, serializer):
        student_class = serializer.validated_data.get('student_class')
        if student_class and student_class.department:
            serializer.validated_data['user']['department'] = student_class.department
        elif self.request.user.department:
            serializer.validated_data['user']['department'] = self.request.user.department
        serializer.save()

    def perform_destroy(self, instance):
        instance.user.delete()

    def destroy(self, request, *args, **kwargs):
        user = request.user
        is_advisor = (user.role == 'staff' and hasattr(user, 'staff') and user.staff.staff_type == 'Advisor')
        is_tutor = (user.role == 'staff' and hasattr(user, 'staff') and user.staff.staff_type == 'Tutor')
        
        student = self.get_object()
        
        if is_tutor:
            if student.tutor != user:
                return Response({'detail': 'Tutors can only delete their own tutored students.'}, status=status.HTTP_403_FORBIDDEN)
        elif user.role not in ['hod', 'dean', 'principal', 'admin'] and not is_advisor:
            return Response({'detail': 'Only Advisors, Tutors (for their own students), HODs, Deans, and Principals can delete students.'}, status=status.HTTP_403_FORBIDDEN)

        if user.role not in ['principal', 'admin'] and not user.is_superuser:
            if not user.can_manage_department(student.user.department_id):
                return Response({'detail': 'Not authorized to delete this student.'}, status=status.HTTP_403_FORBIDDEN)
            
        return super().destroy(request, *args, **kwargs)

    def update(self, request, *args, **kwargs):
        user = request.user
        is_advisor = (user.role == 'staff' and hasattr(user, 'staff') and user.staff.staff_type == 'Advisor')
        is_tutor = (user.role == 'staff' and hasattr(user, 'staff') and user.staff.staff_type == 'Tutor')
        
        student = self.get_object()
        
        if user.role not in ['admin', 'principal', 'dean', 'hod'] and not is_advisor and not (is_tutor and student.tutor == user) and student.advisor != user and getattr(student.student_class, 'advisor', None) != user:
            return Response({'detail': 'Only Advisors, Tutors (for their own students), HODs, Deans, Principals, and Admins can edit students.'}, status=status.HTTP_403_FORBIDDEN)

        if user.role not in ['admin', 'principal'] and not user.is_superuser and student.user.department_id and not user.can_manage_department(student.user.department_id):
            return Response({'detail': 'Not authorized to edit this student.'}, status=status.HTTP_403_FORBIDDEN)
            
        # Support password update directly in update
        user_data = request.data.get('user')
        if user_data and isinstance(user_data, dict) and user_data.get('password'):
            student.user.set_password(user_data.get('password'))
            student.user.save()
        elif request.data.get('password'):
            student.user.set_password(request.data.get('password'))
            student.user.save()

        return super().update(request, *args, **kwargs)

    @action(detail=True, methods=['post'], url_path='change_password')
    def change_password(self, request, pk=None):
        student = self.get_object()
        user = request.user
        is_advisor = (user.role == 'staff' and hasattr(user, 'staff') and user.staff.staff_type == 'Advisor')
        is_tutor = (user.role == 'staff' and hasattr(user, 'staff') and user.staff.staff_type == 'Tutor')
        
        if user.role not in ['admin', 'principal', 'dean', 'hod'] and not is_advisor and not (is_tutor and student.tutor == user) and student.advisor != user and getattr(student.student_class, 'advisor', None) != user:
            return Response({'detail': 'Not authorized to change this student password.'}, status=status.HTTP_403_FORBIDDEN)
            
        new_password = request.data.get('password') or request.data.get('new_password')
        if not new_password:
            return Response({'detail': 'Password is required.'}, status=status.HTTP_400_BAD_REQUEST)
            
        student.user.set_password(new_password)
        student.user.save()
        return Response({'success': True, 'detail': 'Student password updated successfully.'})

    @action(detail=False, methods=['post'], url_path='bulk_create')
    def bulk_create(self, request):
        user = request.user
        is_advisor = (user.role == 'staff' and hasattr(user, 'staff') and user.staff.staff_type == 'Advisor')
        if user.role not in ['hod', 'dean', 'principal', 'admin'] and not is_advisor:
            return Response({'detail': 'Only Advisors, HODs, Deans, and Principals can perform bulk addition of students.'}, status=status.HTTP_403_FORBIDDEN)

        if user.role in ['hod', 'staff'] and not user.department:
            return Response({'detail': 'HOD/Advisor has no department assigned.'}, status=status.HTTP_400_BAD_REQUEST)
            
        file_obj = request.FILES.get('file')
        if not file_obj:
            return Response({'detail': 'No file uploaded.'}, status=status.HTTP_400_BAD_REQUEST)
            
        filename = file_obj.name.lower()
        if not (filename.endswith('.csv') or filename.endswith('.xlsx') or filename.endswith('.xls')):
            return Response({'detail': 'Please upload a CSV (.csv) or Excel (.xlsx, .xls) file.'}, status=status.HTTP_400_BAD_REQUEST)
            
        import csv
        import io
        from django.db import transaction
        
        fieldnames = []
        rows_data = []
        
        if filename.endswith('.csv'):
            encodings = ['utf-8', 'utf-8-sig', 'latin-1']
            reader = None
            decoded = None
            decode_error = None
            
            for enc in encodings:
                try:
                    file_obj.seek(0)
                    decoded = io.TextIOWrapper(file_obj.file, encoding=enc)
                    reader = csv.DictReader(decoded)
                    fieldnames = reader.fieldnames
                    if fieldnames is not None:
                        break
                except Exception as e:
                    decode_error = e
                    if decoded:
                        try:
                            decoded.detach()
                        except Exception:
                            pass
                    continue
            else:
                return Response({'detail': f'Error reading CSV file: {str(decode_error)}'}, status=status.HTTP_400_BAD_REQUEST)
                
            if fieldnames is None:
                fieldnames = []
                
            for row in reader:
                # Skip completely empty rows
                if not row or all(v is None or not str(v).strip() for v in row.values()):
                    continue
                row['_row_idx'] = reader.line_num
                rows_data.append(row)
        else:
            try:
                import openpyxl
                file_obj.seek(0)
                wb = openpyxl.load_workbook(file_obj, data_only=True)
                sheet = wb.active
                
                rows_generator = sheet.iter_rows(values_only=True)
                header_row = next(rows_generator, None)
                if not header_row:
                    return Response({'detail': 'Excel file is empty.'}, status=status.HTTP_400_BAD_REQUEST)
                    
                fieldnames = [str(h).strip() if h is not None else '' for h in header_row]
                
                for excel_row_idx, row_values in enumerate(rows_generator, start=2):
                    # Skip completely empty rows
                    if not row_values or all(v is None or not str(v).strip() for v in row_values):
                        continue
                        
                    row_dict = {}
                    for col_idx, val in enumerate(row_values):
                        if col_idx < len(fieldnames):
                            h = fieldnames[col_idx]
                            if h:
                                row_dict[h] = val if val is not None else ''
                    row_dict['_row_idx'] = excel_row_idx
                    rows_data.append(row_dict)
            except Exception as e:
                return Response({'detail': f'Error reading Excel file: {str(e)}'}, status=status.HTTP_400_BAD_REQUEST)
                
        if not fieldnames:
            return Response({'detail': 'CSV file is empty or invalid.'}, status=status.HTTP_400_BAD_REQUEST)
            
        headers = {self._normalize_header(h): h for h in fieldnames if h}
        
        required_normalized = ['username', 'password', 'class', 'year']
        missing = [req for req in required_normalized if req not in headers]
        if missing:
            return Response({'detail': f'Missing required CSV columns: {", ".join(missing)}'}, status=status.HTTP_400_BAD_REQUEST)
            
        created_count = 0
        failed_count = 0
        errors = []
        
        # Preload usernames, registration numbers, and roll numbers from DB
        existing_usernames = set(User.objects.values_list('username', flat=True))
        existing_reg_nos = set(Student.objects.exclude(reg_no__isnull=True).exclude(reg_no='').values_list('reg_no', flat=True))
        existing_roll_nos = set(Student.objects.exclude(roll_no__isnull=True).exclude(roll_no='').values_list('roll_no', flat=True))
        
        # Preload classes in department with related tutors
        classes_in_dept = list(Class.objects.filter(department=user.department).select_related('tutor1', 'tutor2', 'tutor3', 'advisor'))
        
        # Group valid students by class for equal tutor distribution
        valid_students_by_class = {}
        seen_usernames = set()
        seen_reg_nos = set()
        seen_roll_nos = set()
        
        for row in rows_data:
            row_idx = row['_row_idx']
            
            def get_val(norm_name, default=''):
                orig_name = headers.get(norm_name)
                if orig_name and orig_name in row:
                    val = row[orig_name]
                    if val is None:
                        return default
                    val_str = str(val).strip()
                    try:
                        f_val = float(val_str)
                        if f_val.is_integer():
                            return str(int(f_val))
                    except (ValueError, TypeError):
                        pass
                    return val_str
                return default
                
            username = get_val('username')
            email = get_val('email') or get_val('collegemail') or get_val('mail') or get_val('college_mail') or get_val('email_id') or get_val('emailid')
            reg_no = get_val('regno') or get_val('registerno') or get_val('register_no') or get_val('reg_no')
            roll_no = get_val('rollno') or get_val('roll_no')
            dob_val = get_val('dob') or get_val('dateofbirth') or get_val('date_of_birth')
            profile_photo_val = get_val('profilephoto') or get_val('profile_photo') or get_val('photo') or get_val('image')
            mobile_no = get_val('mobileno') or get_val('mobile_no') or get_val('phone') or get_val('phonenumber')
            class_name = get_val('class')
            year_val = get_val('year')
            password = get_val('password')
            
            row_errors = []
            if not username:
                row_errors.append("Username is empty.")
            if not password:
                row_errors.append("Password is empty.")
            if not class_name or not year_val:
                row_errors.append("Invalid class")
            elif not year_val.isdigit():
                row_errors.append("Invalid class")
                
            if username:
                if username in seen_usernames or username in existing_usernames:
                    row_errors.append("Username already exists")
                
            if reg_no:
                if reg_no in seen_reg_nos or reg_no in existing_reg_nos:
                    row_errors.append("Registration number already exists")
                    
            if roll_no:
                if roll_no in seen_roll_nos or roll_no in existing_roll_nos:
                    row_errors.append("Roll number already exists")
                
            selected_class = None
            if class_name and year_val.isdigit():
                selected_class = self._find_class(class_name, int(year_val), request.user.department, classes=classes_in_dept)
                if not selected_class:
                    row_errors.append("Class not found")
                    
            if row_errors:
                failed_count += 1
                for err in row_errors:
                    errors.append(f"Row {row_idx} : {err}")
                continue
                
            seen_usernames.add(username)
            if reg_no:
                seen_reg_nos.add(reg_no)
            if roll_no:
                seen_roll_nos.add(roll_no)
                
            if selected_class not in valid_students_by_class:
                valid_students_by_class[selected_class] = []
                
            valid_students_by_class[selected_class].append({
                'row_idx': row_idx,
                'username': username,
                'email': email,
                'reg_no': reg_no,
                'roll_no': roll_no,
                'dob_val': dob_val,
                'profile_photo_val': profile_photo_val,
                'mobile_no': mobile_no,
                'password': password
            })
            
        tutor1_count = 0
        tutor2_count = 0
        tutor3_count = 0
        
        valid_students_to_create = []
        for selected_class, students_list in valid_students_by_class.items():
            N = len(students_list)
            if N == 0:
                continue
                
            t1 = selected_class.tutor1
            t2 = selected_class.tutor2
            t3 = selected_class.tutor3
            advisor_user = selected_class.tutor3
            
            g1_size = N // 3 + (1 if N % 3 >= 1 else 0)
            g2_size = N // 3 + (1 if N % 3 >= 2 else 0)
            limit1 = g1_size
            limit2 = g1_size + g2_size
            
            for idx, stud in enumerate(students_list):
                if idx < limit1:
                    assigned_tutor = t1
                elif idx < limit2:
                    assigned_tutor = t2
                else:
                    assigned_tutor = t3
                    
                stud['assigned_tutor'] = assigned_tutor
                stud['advisor_user'] = advisor_user
                stud['selected_class'] = selected_class
                valid_students_to_create.append(stud)
                
        if valid_students_to_create:
            from django.contrib.auth.hashers import make_password
            from django.utils import timezone
            
            password_hash_cache = {}
            users_to_create = []
            
            def parse_date(date_str):
                if not date_str:
                    return None
                date_str = str(date_str).strip()
                import datetime
                for fmt in ('%Y-%m-%d', '%d-%m-%Y', '%d/%m/%Y', '%m/%d/%Y', '%Y/%m/%d'):
                    try:
                        return datetime.datetime.strptime(date_str, fmt).date()
                    except ValueError:
                        continue
                return None

            for stud in valid_students_to_create:
                pw = stud['password']
                if pw not in password_hash_cache:
                    password_hash_cache[pw] = make_password(pw)
                hashed_pw = password_hash_cache[pw]
                
                email = stud['email']
                if email:
                    email = User.objects.normalize_email(email)
                    
                dob_parsed = parse_date(stud['dob_val'])
                user_obj = User(
                    username=stud['username'],
                    email=email,
                    password=hashed_pw,
                    role='student',
                    first_name=stud['username'],
                    department=request.user.department,
                    phone_number=stud['mobile_no'],
                    dob=dob_parsed,
                    profile_photo=stud['profile_photo_val'] if stud['profile_photo_val'] else None,
                    is_staff=False,
                    is_superuser=False,
                    is_active=True,
                    date_joined=timezone.now()
                )
                users_to_create.append(user_obj)
                
            try:
                with transaction.atomic():
                    # Bulk create all Users
                    created_users = User.objects.bulk_create(users_to_create)
                    
                    students_to_create = []
                    for idx, user_obj in enumerate(created_users):
                        stud = valid_students_to_create[idx]
                        
                        student_obj = Student(
                            user=user_obj,
                            student_class=stud['selected_class'],
                            roll_no=stud['roll_no'],
                            reg_no=stud['reg_no'],
                            tutor=stud['assigned_tutor'],
                            advisor=stud['advisor_user']
                        )
                        students_to_create.append(student_obj)
                        
                    # Bulk create all Students
                    Student.objects.bulk_create(students_to_create)
                    
                    created_count = len(students_to_create)
                    for stud in valid_students_to_create:
                        selected_class = stud['selected_class']
                        assigned_tutor = stud['assigned_tutor']
                        if assigned_tutor == selected_class.tutor1:
                            tutor1_count += 1
                        elif assigned_tutor == selected_class.tutor2:
                            tutor2_count += 1
                        else:
                            tutor3_count += 1
                    
            except Exception as e:
                import traceback
                traceback.print_exc()
                failed_count += len(valid_students_to_create)
                for stud in valid_students_to_create:
                    errors.append(f"Row {stud['row_idx']} : {type(e).__name__}: {str(e)}")
                    
        return Response({
            'success': True,
            'created': created_count,
            'failed': failed_count,
            'errors': errors,
            'imported': created_count,
            'tutor1_count': tutor1_count,
            'tutor2_count': tutor2_count,
            'tutor3_count': tutor3_count,
            'summary': {
                'imported': created_count,
                'tutor1': tutor1_count,
                'tutor2': tutor2_count,
                'tutor3': tutor3_count
            },
            'detail': f"Successfully imported {created_count} students.\nTutor 1: {tutor1_count} students\nTutor 2: {tutor2_count} students\nTutor 3: {tutor3_count} students"
        }, status=status.HTTP_200_OK)

    def _normalize_header(self, h):
        return h.lower().replace(' ', '').replace('_', '').replace('-', '')

    def _normalize_string(self, s):
        if not s:
            return ""
        return str(s).lower().replace(' ', '').replace('_', '').replace('.', '').replace('-', '')

    def _find_class(self, class_str, year_val, dept, classes=None):
        if not class_str or year_val is None:
            return None
            
        target = self._normalize_string(class_str)
        if classes is None:
            classes = Class.objects.filter(department=dept, year=year_val)
        else:
            classes = [c for c in classes if c.year == year_val]
            
        # Try direct name + section match
        for c in classes:
            combined = self._normalize_string(c.name + c.section)
            if target == combined:
                return c
                
        # Try name match
        for c in classes:
            name_norm = self._normalize_string(c.name)
            if target == name_norm:
                return c
                
        # Try finding name and section as sub-parts of target
        for c in classes:
            name_norm = self._normalize_string(c.name)
            sec_norm = self._normalize_string(c.section)
            if name_norm and name_norm in target:
                if not sec_norm or sec_norm in target:
                    return c
                    
        # Try matching string representation
        for c in classes:
            str_norm = self._normalize_string(str(c))
            if target == str_norm:
                return c
                
        return None

    @action(detail=False, methods=['post', 'delete'], url_path='delete_all')
    def delete_all(self, request):
        user = request.user
        is_advisor = (user.role == 'staff' and hasattr(user, 'staff') and user.staff.staff_type == 'Advisor')
        if user.role not in ['hod', 'dean', 'principal', 'admin'] and not is_advisor:
            return Response({'detail': 'Only Advisors, HODs, Deans, and Principals can bulk delete students.'}, status=status.HTTP_403_FORBIDDEN)

        if user.role in ['hod', 'staff'] and not user.department:
            return Response({'detail': 'User has no department assigned.'}, status=status.HTTP_400_BAD_REQUEST)

        from accounts.models import Class
        advised_class = Class.objects.filter(advisor=user).first()
        if advised_class:
            students_qs = Student.objects.filter(student_class=advised_class)
        else:
            students_qs = Student.objects.filter(user__department=user.department)

        student_user_ids = list(students_qs.values_list('user_id', flat=True))
        deleted_count = User.objects.filter(id__in=student_user_ids, role='student').delete()[0]

        return Response({
            'detail': f'Successfully deleted {deleted_count} students.',
            'deleted_count': deleted_count
        }, status=status.HTTP_200_OK)

class StaffViewSet(viewsets.ModelViewSet):
    queryset = Staff.objects.all()
    serializer_class = StaffSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        queryset = Staff.objects.all().select_related('user', 'user__department')
        managed = self.request.user.get_managed_department_ids()
        if managed is not None:
            queryset = queryset.filter(user__department_id__in=managed)
        dept_id = self.request.query_params.get('department')
        if dept_id:
            queryset = queryset.filter(user__department_id=dept_id)
        return queryset

    def perform_create(self, serializer):
        user = self.request.user
        from rest_framework.exceptions import PermissionDenied
        if user.role not in ['hod', 'dean', 'principal', 'admin'] and not user.is_superuser:
            raise PermissionDenied('Only HOD, Dean, Principal, or Admin can create staff.')
        if user.role == 'hod' and user.department:
            serializer.validated_data['user']['department'] = user.department
        else:
            dept = serializer.validated_data.get('user', {}).get('department') or user.department
            if dept and not user.can_manage_department(dept.id):
                raise PermissionDenied('Not authorized to add staff to this department.')
            if dept:
                serializer.validated_data['user']['department'] = dept
        serializer.save()

    def perform_update(self, serializer):
        user = self.request.user
        instance = self.get_object()
        from rest_framework.exceptions import PermissionDenied
        if user.role not in ['hod', 'dean', 'principal', 'admin'] and not user.is_superuser:
            raise PermissionDenied('Not authorized to update staff.')
        if not user.can_manage_department(instance.user.department_id):
            raise PermissionDenied('Not authorized to update staff in this department.')
        serializer.save()

    def perform_destroy(self, instance):
        user = self.request.user
        from rest_framework.exceptions import PermissionDenied
        if user.role not in ['hod', 'dean', 'principal', 'admin'] and not user.is_superuser:
            raise PermissionDenied('Not authorized to delete staff.')
        if not user.can_manage_department(instance.user.department_id):
            raise PermissionDenied('Not authorized to delete staff in this department.')
        instance.user.delete()

@api_view(['GET'])
@permission_classes([permissions.IsAuthenticated])
def api_hod_dashboard_stats(request):
    if request.user.role not in ['hod', 'dean', 'principal', 'admin'] and not request.user.is_superuser:
        return Response({'detail': 'Unauthorized'}, status=status.HTTP_403_FORBIDDEN)

    dept_param = request.query_params.get('department_id')
    managed_depts = request.user.get_managed_department_ids()

    if dept_param:
        try:
            dept_id = int(dept_param)
        except ValueError:
            return Response({'detail': 'Invalid department_id'}, status=status.HTTP_400_BAD_REQUEST)
        if not request.user.can_manage_department(dept_id):
            return Response({'detail': 'Unauthorized for this department'}, status=status.HTTP_403_FORBIDDEN)
        target_dept_ids = {dept_id}
    else:
        target_dept_ids = managed_depts  # None means all departments

    if target_dept_ids is None:
        students = Student.objects.all()
        staff_qs = Staff.objects.all()
        all_classes = Class.objects.all().select_related('department')
        depts_qs = Department.objects.all().order_by('name')
    else:
        students = Student.objects.filter(user__department_id__in=target_dept_ids)
        staff_qs = Staff.objects.filter(user__department_id__in=target_dept_ids)
        all_classes = Class.objects.filter(department_id__in=target_dept_ids).select_related('department')
        depts_qs = Department.objects.filter(id__in=target_dept_ids).order_by('name')

    total_students = students.count()
    total_staff = staff_qs.count()

    import datetime
    today = datetime.date.today()
    from attendance.models import Attendance
    from leave.models import Leave
    from django.db.models import Count

    present_students = Attendance.objects.filter(
        student__in=students,
        date=today,
        schedule__period=1,
        status='Present'
    ).count()

    absent_students = Attendance.objects.filter(
        student__in=students,
        date=today,
        schedule__period=1,
        status='Absent'
    ).count()

    od_students_today = Attendance.objects.filter(
        student__in=students,
        date=today,
        schedule__period=1,
        status='OD'
    ).count()

    pending_leave_approvals = Leave.objects.filter(
        student__in=students,
        leave_type='Leave',
        hod_approved='Pending'
    ).count()

    pending_od_approvals = Leave.objects.filter(
        student__in=students,
        leave_type='OD',
        hod_approved='Pending'
    ).count()

    # Pre-fetch all class-level stats for today period 1 in a single query
    attendance_counts = Attendance.objects.filter(
        student__student_class__in=all_classes,
        date=today,
        schedule__period=1
    ).values('student__student_class_id', 'status').annotate(count=Count('id'))

    class_stats = {cls.id: {'Present': 0, 'Absent': 0, 'OD': 0} for cls in all_classes}
    for item in attendance_counts:
        cls_id = item['student__student_class_id']
        att_status = item['status']
        count = item['count']
        if cls_id in class_stats and att_status in class_stats[cls_id]:
            class_stats[cls_id][att_status] = count

    year_stats = []
    for y in [1, 2, 3, 4]:
        classes_in_year = [cls for cls in all_classes if cls.year == y]

        y_present = sum(class_stats[cls.id]['Present'] for cls in classes_in_year)
        y_absent = sum(class_stats[cls.id]['Absent'] for cls in classes_in_year)
        y_od = sum(class_stats[cls.id]['OD'] for cls in classes_in_year)

        classes_data = []
        for cls in classes_in_year:
            classes_data.append({
                'class_id': cls.id,
                'class_name': str(cls),
                'department_id': cls.department_id,
                'department_name': cls.department.name if cls.department else '',
                'present': class_stats[cls.id]['Present'],
                'absent': class_stats[cls.id]['Absent'],
                'od': class_stats[cls.id]['OD']
            })

        year_stats.append({
            'year': y,
            'present': y_present,
            'absent': y_absent,
            'od': y_od,
            'classes': classes_data
        })

    # Department-wise summary (useful for Dean with multiple depts & Principal)
    dept_student_counts = dict(
        students.values('user__department_id').annotate(c=Count('user_id')).values_list('user__department_id', 'c')
    )
    dept_staff_counts = dict(
        staff_qs.values('user__department_id').annotate(c=Count('user_id')).values_list('user__department_id', 'c')
    )
    dept_class_counts = {}
    for cls in all_classes:
        dept_class_counts[cls.department_id] = dept_class_counts.get(cls.department_id, 0) + 1

    department_stats = []
    for d in depts_qs:
        d_classes = [cls for cls in all_classes if cls.department_id == d.id]
        department_stats.append({
            'department_id': d.id,
            'department_name': d.name,
            'total_students': dept_student_counts.get(d.id, 0),
            'total_staff': dept_staff_counts.get(d.id, 0),
            'total_classes': dept_class_counts.get(d.id, 0),
            'present': sum(class_stats[cls.id]['Present'] for cls in d_classes),
            'absent': sum(class_stats[cls.id]['Absent'] for cls in d_classes),
            'od': sum(class_stats[cls.id]['OD'] for cls in d_classes),
        })

    extra_counts = {}
    if request.user.role in ['principal', 'admin'] or request.user.is_superuser:
        extra_counts = {
            'total_departments': Department.objects.count(),
            'total_deans': User.objects.filter(role='dean').count(),
            'total_hods': User.objects.filter(role='hod').count(),
            'total_classes': all_classes.count(),
        }
    elif request.user.role == 'dean':
        extra_counts = {
            'total_departments': len(target_dept_ids) if target_dept_ids is not None else Department.objects.count(),
            'total_hods': request.user.managed_hods.count(),
            'total_classes': all_classes.count(),
        }

    return Response({
        'total_students': total_students,
        'total_staff': total_staff,
        'present_students': present_students,
        'absent_students': absent_students,
        'od_students_today': od_students_today,
        'pending_leave_approvals': pending_leave_approvals,
        'pending_od_approvals': pending_od_approvals,
        'year_stats': year_stats,
        'department_stats': department_stats,
        **extra_counts,
    })


@api_view(['GET'])
@permission_classes([permissions.IsAuthenticated])
def api_advisor_live_attendance(request):
    if request.user.role != 'staff':
        return Response({'detail': 'Unauthorized'}, status=status.HTTP_403_FORBIDDEN)
    from accounts.models import Class
    from accounts.utils import get_live_class_attendance_matrix
    advised_class = Class.objects.filter(advisor=request.user).first()
    if not advised_class:
        return Response({'detail': 'You do not advise any class.'}, status=status.HTTP_404_NOT_FOUND)
    
    matrix = get_live_class_attendance_matrix(advised_class)
    scheds = []
    for s in matrix['schedules']:
        scheds.append({
            'id': s.id,
            'subject_name': s.subject.name,
            'period': s.period,
            'start_time': s.start_time.strftime('%H:%M'),
            'end_time': s.end_time.strftime('%H:%M')
        })
    matrix['schedules'] = scheds
    matrix['class_name'] = str(advised_class)
    matrix['class_dept'] = advised_class.department.name if advised_class.department else ''
    matrix['class_year'] = advised_class.year
    matrix['class_only_name'] = advised_class.name
    matrix['class_section'] = advised_class.section
    matrix['date'] = matrix['date'].strftime('%Y-%m-%d')
    return Response(matrix)

@api_view(['GET'])
@permission_classes([permissions.IsAuthenticated])
def api_hod_morning_attendance(request):
    if request.user.role not in ['hod', 'dean', 'principal', 'admin'] and not request.user.is_superuser:
        return Response({'detail': 'Unauthorized'}, status=status.HTTP_403_FORBIDDEN)

    class_id = request.query_params.get('class_id')
    if class_id:
        from accounts.models import Class
        from accounts.utils import get_live_class_attendance_matrix
        from django.shortcuts import get_object_or_404
        target_class = get_object_or_404(Class, id=class_id)
        if not request.user.can_manage_department(target_class.department_id):
            return Response({'detail': 'Unauthorized for this class.'}, status=status.HTTP_403_FORBIDDEN)
        matrix = get_live_class_attendance_matrix(target_class)
        scheds = []
        for s in matrix['schedules']:
            scheds.append({
                'id': s.id,
                'subject_name': s.subject.name,
                'period': s.period,
                'start_time': s.start_time.strftime('%H:%M'),
                'end_time': s.end_time.strftime('%H:%M')
            })
        matrix['schedules'] = scheds
        matrix['class_name'] = str(target_class)
        matrix['class_dept'] = target_class.department.name if target_class.department else ''
        matrix['class_year'] = target_class.year
        matrix['class_only_name'] = target_class.name
        matrix['class_section'] = target_class.section
        matrix['date'] = matrix['date'].strftime('%Y-%m-%d')
        return Response(matrix)

    from accounts.models import Class, Student
    from attendance.models import Attendance
    import datetime
    from django.db.models import Count

    today = datetime.date.today()
    managed = request.user.get_managed_department_ids()
    classes = Class.objects.all().select_related('advisor', 'department')
    if managed is not None:
        classes = classes.filter(department_id__in=managed)

    dept_param = request.query_params.get('department_id')
    if dept_param:
        try:
            dept_id = int(dept_param)
        except ValueError:
            return Response({'detail': 'Invalid department_id'}, status=status.HTTP_400_BAD_REQUEST)
        if not request.user.can_manage_department(dept_id):
            return Response({'detail': 'Unauthorized for this department.'}, status=status.HTTP_403_FORBIDDEN)
        classes = classes.filter(department_id=dept_id)

    student_counts = Student.objects.filter(student_class__in=classes).values('student_class_id').annotate(count=Count('user_id'))
    att_counts = Attendance.objects.filter(student__student_class__in=classes, date=today, schedule__period=1).values('student__student_class_id', 'status').annotate(count=Count('id'))

    student_count_map = {item['student_class_id']: item['count'] for item in student_counts}
    att_count_map = {}
    for item in att_counts:
        cls_id = item['student__student_class_id']
        st = item['status']
        if cls_id not in att_count_map:
            att_count_map[cls_id] = {'Present': 0, 'Absent': 0, 'OD': 0}
        if st in att_count_map[cls_id]:
            att_count_map[cls_id][st] = item['count']

    result = []
    for c in classes:
        total_students = student_count_map.get(c.id, 0)
        c_att = att_count_map.get(c.id, {'Present': 0, 'Absent': 0, 'OD': 0})
        advisor_name = f"{c.advisor.first_name} {c.advisor.last_name}".strip() if c.advisor else "Not Assigned"
        result.append({
            'class_id': c.id,
            'class_name': c.name,
            'year': c.year,
            'section': c.section,
            'department_id': c.department_id,
            'department_name': c.department.name if c.department else '',
            'total_students': total_students,
            'present_count': c_att.get('Present', 0),
            'absent_count': c_att.get('Absent', 0),
            'od_count': c_att.get('OD', 0),
            'advisor_name': advisor_name
        })

    return Response(result)


@api_view(['POST'])
@permission_classes([permissions.IsAuthenticated])
def api_system_reset(request):
    user = request.user
    if user.role not in ['principal', 'admin'] and not user.is_superuser:
        return Response({'detail': 'Only Principal or Admin can perform a system reset.'}, status=status.HTTP_403_FORBIDDEN)

    password = request.data.get('password')
    confirmation = request.data.get('confirmation')

    if not password:
        return Response({'detail': 'Password is required to authorize system reset.'}, status=status.HTTP_400_BAD_REQUEST)

    if not user.check_password(password):
        return Response({'detail': 'Incorrect password. System reset aborted.'}, status=status.HTTP_403_FORBIDDEN)

    if confirmation != 'RESET':
        return Response({'detail': 'Please type RESET to confirm.'}, status=status.HTTP_400_BAD_REQUEST)

    from django.db import transaction
    from attendance.models import Attendance, OTP, PeriodLock
    from leave.models import Leave
    from timetable.models import Schedule

    with transaction.atomic():
        deleted_counts = {
            'attendances': Attendance.objects.all().delete()[0],
            'otps': OTP.objects.all().delete()[0],
            'period_locks': PeriodLock.objects.all().delete()[0],
            'leaves': Leave.objects.all().delete()[0],
            'schedules': Schedule.objects.all().delete()[0],
            'subjects': Subject.objects.all().delete()[0],
            'classes': Class.objects.all().delete()[0],
            'departments': Department.objects.all().delete()[0],
            'users': User.objects.exclude(Q(role='principal') | Q(id=user.id)).delete()[0],
        }

    return Response({
        'detail': 'System reset complete. All data and non-Principal users have been deleted.',
        'deleted': deleted_counts,
    }, status=status.HTTP_200_OK)

