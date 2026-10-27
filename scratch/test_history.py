import os
import sys
import django

sys.path.append(os.path.abspath(os.path.dirname(__file__)))
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'attendance_system.settings')
django.setup()

from django.contrib.auth import get_user_model
from attendance.models import PeriodLock
from attendance.api_views import AttendanceViewSet
from rest_framework.test import APIRequestFactory, force_authenticate

User = get_user_model()

# Find a staff user with PeriodLocks
lock = PeriodLock.objects.first()
if not lock:
    print("No PeriodLocks found in the database. Creating one to test...")
    # Let's find any staff and class
    staff_user = User.objects.filter(role='staff').first()
    from accounts.models import Class
    clazz = Class.objects.first()
    if staff_user and clazz:
        import datetime
        lock = PeriodLock.objects.create(
            staff=staff_user,
            student_class=clazz,
            date=datetime.date.today(),
            period=1
        )
        print("Created temporary PeriodLock:", lock)
    else:
        print("Cannot create PeriodLock because staff or class is missing.")
        exit(1)

staff = lock.staff
print(f"Testing with staff user: {staff.username}")

factory = APIRequestFactory()
request = factory.get('/api/attendances/staff-marked-history/')
force_authenticate(request, user=staff)

view = AttendanceViewSet.as_view({'get': 'staff_marked_history'})
try:
    response = view(request)
    print("STATUS CODE:", response.status_code)
    print("DATA:")
    import pprint
    pprint.pprint(response.data)
except Exception as e:
    import traceback
    traceback.print_exc()
