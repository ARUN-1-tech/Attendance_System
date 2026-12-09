from django.contrib.auth.hashers import make_password
from django.db import migrations


def create_default_principal(apps, schema_editor):
    User = apps.get_model('accounts', 'User')
    if not User.objects.filter(username='principal').exists():
        User.objects.create(
            username='principal',
            password=make_password('Principal@123'),
            role='principal',
            first_name='Principal',
            last_name='NGP',
            email='principal@drngpit.ac.in',
            is_active=True,
        )


class Migration(migrations.Migration):

    dependencies = [
        ('accounts', '0022_user_managed_hods_alter_user_role'),
    ]

    operations = [
        migrations.RunPython(create_default_principal, migrations.RunPython.noop),
    ]
