from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response

from apps.accounts.viewsets import TenantModelViewSet

from .models import RecordedLecture
from .serializers import RecordedLectureSerializer


class RecordedLectureViewSet(TenantModelViewSet):
    queryset = RecordedLecture.objects.select_related(
        "subject", "semester__course", "section", "created_by"
    )
    serializer_class = RecordedLectureSerializer
    write_roles = {"super_admin", "college_admin", "hod", "faculty"}
    student_scope_field = "section_id"
    student_scope_by = "section"
    search_fields = ["title", "description", "subject__name", "subject__code"]
    filterset_fields = ["subject", "semester", "section"]
    ordering_fields = ["created_at", "updated_at", "title"]

    def get_create_kwargs(self):
        return {"created_by": self.request.user}

    def _ensure_can_manage(self, instance):
        user = self.request.user
        if user.is_staff or user.role in {"super_admin", "college_admin", "hod"}:
            return
        if user.role == "faculty" and instance.created_by_id == user.id:
            return
        raise PermissionDenied("You can only manage lectures you created.")

    def perform_update(self, serializer):
        self._ensure_can_manage(serializer.instance)
        super().perform_update(serializer)

    def perform_destroy(self, instance):
        self._ensure_can_manage(instance)
        super().perform_destroy(instance)

    @action(detail=False, methods=["get"])
    def subjects(self, request):
        queryset = self.get_queryset()
        rows = (
            queryset.order_by("subject__code", "subject__name")
            .values("subject_id", "subject__code", "subject__name")
            .distinct()
        )
        return Response(
            [
                {
                    "id": row["subject_id"],
                    "code": row["subject__code"],
                    "name": row["subject__name"],
                }
                for row in rows
            ]
        )
