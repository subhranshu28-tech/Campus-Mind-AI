import re
from urllib.parse import parse_qs, urlparse

from django.core.exceptions import ObjectDoesNotExist
from rest_framework import serializers

from apps.campus.models import TeachingAssignment

from .models import RecordedLecture

YOUTUBE_VIDEO_ID_RE = re.compile(r"^[A-Za-z0-9_-]{11}$")
YOUTUBE_HOSTS = {
    "youtube.com",
    "www.youtube.com",
    "m.youtube.com",
    "music.youtube.com",
    "youtube-nocookie.com",
    "www.youtube-nocookie.com",
    "youtu.be",
    "www.youtu.be",
}


def extract_youtube_video_id(url):
    """Return the 11-character video id from a YouTube URL.

    Supports watch, youtu.be, embed, shorts, live, and nocookie links. Raises
    ``ValueError`` for anything that is not a YouTube video URL.
    """

    if not isinstance(url, str):
        raise ValueError("Enter a YouTube video URL.")
    candidate = url.strip()
    if not candidate:
        raise ValueError("Enter a YouTube video URL.")
    if "://" not in candidate:
        candidate = f"https://{candidate}"
    parsed = urlparse(candidate)
    if parsed.scheme not in {"http", "https"}:
        raise ValueError("Enter a valid YouTube video URL.")
    host = (parsed.hostname or "").lower()
    if host not in YOUTUBE_HOSTS:
        raise ValueError("Only YouTube links are supported.")

    video_id = None
    parts = [part for part in parsed.path.split("/") if part]
    if host in {"youtu.be", "www.youtu.be"}:
        video_id = parts[0] if parts else None
    elif parts[:1] == ["watch"]:
        video_id = (parse_qs(parsed.query).get("v") or [None])[0]
    elif parts[:1] in (["embed"], ["shorts"], ["live"], ["v"]) and len(parts) > 1:
        video_id = parts[1]
    if not video_id or not YOUTUBE_VIDEO_ID_RE.fullmatch(video_id):
        raise ValueError("Enter a valid YouTube video URL.")
    return video_id


class RecordedLectureSerializer(serializers.ModelSerializer):
    youtube_url = serializers.CharField(
        write_only=True, required=False, allow_blank=True, max_length=500
    )
    video_id = serializers.CharField(read_only=True)
    embed_url = serializers.SerializerMethodField()
    subject_name = serializers.CharField(source="subject.name", read_only=True)
    subject_code = serializers.CharField(source="subject.code", read_only=True)
    semester_label = serializers.CharField(source="semester.__str__", read_only=True)
    section_name = serializers.CharField(source="section.name", read_only=True)
    created_by_id = serializers.IntegerField(read_only=True)
    created_by_name = serializers.CharField(source="created_by.get_full_name", read_only=True)

    class Meta:
        model = RecordedLecture
        fields = (
            "id",
            "title",
            "description",
            "subject",
            "subject_name",
            "subject_code",
            "semester",
            "semester_label",
            "section",
            "section_name",
            "video_id",
            "embed_url",
            "youtube_url",
            "created_by_id",
            "created_by_name",
            "created_at",
            "updated_at",
        )
        read_only_fields = (
            "id",
            "video_id",
            "embed_url",
            "created_by_id",
            "created_by_name",
            "created_at",
            "updated_at",
        )

    def validate_title(self, value):
        title = value.strip()
        if not title:
            raise serializers.ValidationError("Enter a title for this lecture.")
        return title

    def validate_description(self, value):
        return (value or "").strip()

    def get_embed_url(self, obj):
        return f"https://www.youtube-nocookie.com/embed/{obj.video_id}?rel=0"

    def validate(self, attrs):
        attrs = super().validate(attrs)
        instance = getattr(self, "instance", None)
        errors = {}

        raw_url = attrs.pop("youtube_url", None)
        if raw_url is not None:
            if not raw_url.strip():
                if instance is None:
                    errors["youtube_url"] = "Enter a YouTube video URL."
            else:
                try:
                    attrs["video_id"] = extract_youtube_video_id(raw_url)
                except ValueError as error:
                    errors["youtube_url"] = str(error)
        elif instance is None:
            errors["youtube_url"] = "Enter a YouTube video URL."

        subject = attrs.get("subject", getattr(instance, "subject", None))
        semester = attrs.get("semester", getattr(instance, "semester", None))
        section = attrs.get("section", getattr(instance, "section", None))

        if semester and section and section.semester_id != semester.id:
            errors["section"] = "Section must belong to the selected class."
        if semester and subject and subject.semester_id != semester.id:
            errors["subject"] = "Subject must belong to the selected class."
        if subject and section and subject.semester_id != section.semester_id:
            errors.setdefault("subject", "Subject must belong to the section's class.")

        request = self.context.get("request")
        user = getattr(request, "user", None)
        if (
            user is not None
            and not user.is_staff
            and getattr(user, "role", None) == "faculty"
            and subject is not None
            and section is not None
        ):
            try:
                faculty = user.faculty_record
            except ObjectDoesNotExist:
                errors["detail"] = "No faculty profile is linked to this account."
            else:
                if not TeachingAssignment.objects.filter(
                    faculty=faculty, subject=subject, section=section
                ).exists():
                    errors["subject"] = (
                        "You can only add lectures for subjects assigned to you in this section."
                    )

        if errors:
            raise serializers.ValidationError(errors)
        return attrs
