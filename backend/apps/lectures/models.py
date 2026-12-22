from django.conf import settings
from django.db import models


class RecordedLecture(models.Model):
    """A YouTube-hosted lecture assigned to one class section and subject.

    Only the parsed YouTube video id is stored so the raw URL never has to be
    shown to students or exposed by the API.
    """

    college = models.ForeignKey(
        "accounts.College",
        on_delete=models.CASCADE,
        related_name="recorded_lectures",
    )
    title = models.CharField(max_length=200)
    description = models.TextField(max_length=4000, blank=True)
    subject = models.ForeignKey(
        "campus.Subject",
        on_delete=models.CASCADE,
        related_name="recorded_lectures",
    )
    semester = models.ForeignKey(
        "campus.Semester",
        on_delete=models.PROTECT,
        related_name="recorded_lectures",
    )
    section = models.ForeignKey(
        "campus.Section",
        on_delete=models.PROTECT,
        related_name="recorded_lectures",
    )
    video_id = models.CharField(max_length=11)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="recorded_lectures",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at", "-id"]
        indexes = [
            models.Index(
                fields=["college", "section", "-created_at"],
                name="lecture_college_section_idx",
            ),
            models.Index(
                fields=["college", "subject"],
                name="lecture_college_subject_idx",
            ),
        ]

    def clean(self):
        from django.core.exceptions import ValidationError

        errors = {}
        if self.semester_id and self.section_id and self.section.semester_id != self.semester_id:
            errors["section"] = "Section must belong to the selected class."
        if self.semester_id and self.subject_id and self.subject.semester_id != self.semester_id:
            errors["subject"] = "Subject must belong to the selected class."
        if errors:
            raise ValidationError(errors)

    def __str__(self):
        return f"{self.subject.code} · {self.title}"
