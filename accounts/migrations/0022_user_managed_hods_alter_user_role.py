from django.conf import settings
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('accounts', '0021_alter_subject_subject_type'),
    ]

    operations = [
        migrations.AddField(
            model_name='user',
            name='managed_hods',
            field=models.ManyToManyField(
                blank=True,
                limit_choices_to={'role': 'hod'},
                related_name='managing_deans',
                to=settings.AUTH_USER_MODEL,
            ),
        ),
        migrations.AlterField(
            model_name='user',
            name='role',
            field=models.CharField(
                choices=[
                    ('student', 'Student'),
                    ('staff', 'Staff'),
                    ('hod', 'HOD'),
                    ('dean', 'Dean'),
                    ('principal', 'Principal'),
                    ('admin', 'Admin'),
                ],
                default='student',
                max_length=20,
            ),
        ),
    ]
