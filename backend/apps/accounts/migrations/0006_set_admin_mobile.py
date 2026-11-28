from django.db import migrations
from django.db.models import Q

ADMIN_MOBILE = "917205394160"  # +91 7205394160, normalised


def set_admin_mobile(apps, schema_editor):
    """Give the first active admin account the requested mobile login number."""
    User = apps.get_model("accounts", "User")
    admin = (
        User.objects.filter(is_active=True)
        .filter(Q(role__in=["college_admin", "super_admin"]) | Q(is_staff=True))
        .order_by("id")
        .first()
    )
    if admin is None:
        return
    # The field is unique; free the number if some other account holds it.
    User.objects.filter(mobile_number=ADMIN_MOBILE).exclude(pk=admin.pk).update(mobile_number=None)
    admin.mobile_number = ADMIN_MOBILE
    admin.save(update_fields=["mobile_number"])


def unset_admin_mobile(apps, schema_editor):
    User = apps.get_model("accounts", "User")
    User.objects.filter(mobile_number=ADMIN_MOBILE).update(mobile_number=None)


class Migration(migrations.Migration):

    dependencies = [
        ("accounts", "0005_user_mobile_number"),
    ]

    operations = [
        migrations.RunPython(set_admin_mobile, unset_admin_mobile),
    ]
