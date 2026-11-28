from rest_framework import serializers

from .mobile import mobile_number_taken, normalize_mobile
from .models import User


class TenantScopedUniqueNameMixin:
    """Check ``(college, <field>)`` unique constraints in the serializer.

    The ``college`` field is read-only on tenant-owned serializers (it is set
    from the session), so DRF skips its automatic ``UniqueTogetherValidator``.
    This mixin restores the friendly validation error instead of letting the
    insert fail with an ``IntegrityError``.
    """

    unique_name_fields = ("name",)
    unique_name_message = "A record with this {field} already exists in your college."

    def validate(self, attrs):
        attrs = super().validate(attrs)
        request = self.context.get("request")
        college_id = getattr(getattr(request, "user", None), "college_id", None)
        if college_id:
            for field in self.unique_name_fields:
                value = attrs.get(field, getattr(self.instance, field, None))
                if value is None:
                    continue
                queryset = self.Meta.model.objects.filter(
                    college_id=college_id, **{field: value}
                )
                if self.instance is not None:
                    queryset = queryset.exclude(pk=self.instance.pk)
                if queryset.exists():
                    raise serializers.ValidationError(
                        {field: self.unique_name_message.format(field=field)}
                    )
        return attrs


class CurrentUserSerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(source="get_full_name", read_only=True)
    schedule_weekdays = serializers.IntegerField(source="college.schedule_weekdays", read_only=True)
    schedule_periods = serializers.IntegerField(source="college.schedule_periods", read_only=True)
    two_factor_recovery_count = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = (
            "id", "username", "email", "first_name", "last_name", "full_name",
            "role", "is_staff", "college", "schedule_weekdays", "schedule_periods",
            "mobile_number", "two_factor_enabled", "two_factor_recovery_count",
        )

    def get_two_factor_recovery_count(self, obj):
        from .two_factor import recovery_count

        return recovery_count(obj) if obj.two_factor_enabled else 0


class MobileNumberSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ("mobile_number",)
        extra_kwargs = {
            "mobile_number": {
                "required": False,
                "allow_blank": True,
                "allow_null": True,
                "max_length": 20,
            }
        }

    def validate_mobile_number(self, value):
        normalized = normalize_mobile(value)
        if value and not normalized:
            raise serializers.ValidationError("Enter a valid mobile number (7-15 digits).")
        if mobile_number_taken(normalized, exclude_pk=getattr(self.instance, "pk", None)):
            raise serializers.ValidationError("This mobile number is already registered.")
        return normalized or None
