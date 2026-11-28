from django.contrib.auth.models import AbstractUser
from django.db import models
from django.utils.text import slugify


class College(models.Model):
    name = models.CharField(max_length=180)
    slug = models.SlugField(max_length=200, unique=True)
    code = models.CharField(max_length=24, unique=True)
    email = models.EmailField(blank=True)
    is_active = models.BooleanField(default=True)
    schedule_weekdays = models.PositiveSmallIntegerField(default=5)
    schedule_periods = models.PositiveSmallIntegerField(default=8)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["name"]
        constraints = [
            models.CheckConstraint(condition=models.Q(schedule_weekdays__gte=1, schedule_weekdays__lte=7), name="college_schedule_weekdays_valid"),
            models.CheckConstraint(condition=models.Q(schedule_periods__gte=1, schedule_periods__lte=12), name="college_schedule_periods_valid"),
        ]

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = slugify(self.name)
        super().save(*args, **kwargs)

    def __str__(self):
        return self.name


class User(AbstractUser):
    class Role(models.TextChoices):
        SUPER_ADMIN = "super_admin", "Super Admin"
        COLLEGE_ADMIN = "college_admin", "College Admin"
        HOD = "hod", "HOD"
        FACULTY = "faculty", "Faculty"
        STUDENT = "student", "Student"
        PARENT = "parent", "Parent"
        LIBRARIAN = "librarian", "Librarian"
        ACCOUNTANT = "accountant", "Accountant"
        HOSTEL_WARDEN = "hostel_warden", "Hostel Warden"

    email = models.EmailField(unique=True)
    mobile_number = models.CharField(max_length=20, unique=True, null=True, blank=True)
    role = models.CharField(max_length=20, choices=Role.choices, default=Role.STUDENT)
    college = models.ForeignKey("accounts.College", null=True, blank=True, on_delete=models.PROTECT, related_name="users")
    updated_at = models.DateTimeField(auto_now=True)

    # TOTP second factor. The secret is stored server-side and never exposed
    # after setup; recovery codes are kept as one-way hashes.
    two_factor_enabled = models.BooleanField(default=False)
    two_factor_secret = models.CharField(max_length=64, blank=True)
    two_factor_last_counter = models.BigIntegerField(default=0)
    two_factor_recovery_hashes = models.TextField(blank=True)
    two_factor_enabled_at = models.DateTimeField(null=True, blank=True)

    REQUIRED_FIELDS = ["email"]

    def __str__(self):
        return self.get_full_name() or self.username
