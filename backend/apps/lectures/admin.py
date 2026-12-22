from django.contrib import admin

from .models import RecordedLecture


@admin.register(RecordedLecture)
class RecordedLectureAdmin(admin.ModelAdmin):
    list_display = ("title", "subject", "semester", "section", "video_id", "created_by", "created_at")
    list_filter = ("semester", "section", "subject__course__department__college")
    search_fields = ("title", "description", "subject__code", "subject__name", "video_id")
    readonly_fields = ("video_id", "created_by", "created_at", "updated_at")
