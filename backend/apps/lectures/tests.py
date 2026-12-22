from django.test import SimpleTestCase

from apps.accounts.testing import ERPAPITestCase
from apps.campus.models import Section, Semester, Subject, TeachingAssignment

from .models import RecordedLecture
from .serializers import extract_youtube_video_id


class YouTubeUrlParserTests(SimpleTestCase):
    def test_extracts_video_id_from_supported_urls(self):
        cases = {
            "https://www.youtube.com/watch?v=dQw4w9WgXcQ": "dQw4w9WgXcQ",
            "https://youtube.com/watch?v=dQw4w9WgXcQ&list=PL123": "dQw4w9WgXcQ",
            "https://m.youtube.com/watch?v=dQw4w9WgXcQ": "dQw4w9WgXcQ",
            "https://youtu.be/dQw4w9WgXcQ?t=10": "dQw4w9WgXcQ",
            "https://www.youtube.com/embed/dQw4w9WgXcQ": "dQw4w9WgXcQ",
            "https://www.youtube.com/shorts/dQw4w9WgXcQ": "dQw4w9WgXcQ",
            "https://www.youtube.com/live/dQw4w9WgXcQ": "dQw4w9WgXcQ",
            "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ": "dQw4w9WgXcQ",
            "youtu.be/dQw4w9WgXcQ": "dQw4w9WgXcQ",
        }
        for url, expected in cases.items():
            with self.subTest(url=url):
                self.assertEqual(extract_youtube_video_id(url), expected)

    def test_rejects_non_youtube_and_malformed_urls(self):
        bad_urls = [
            "",
            "not a url",
            "https://vimeo.com/123456",
            "https://evil-youtube.com/watch?v=dQw4w9WgXcQ",
            "https://www.youtube.com/watch?v=short",
            "https://www.youtube.com/watch?list=PL123",
            "https://www.youtube.com/channel/UC123",
            "dQw4w9WgXcQ",
        ]
        for url in bad_urls:
            with self.subTest(url=url):
                with self.assertRaises(ValueError):
                    extract_youtube_video_id(url)


class RecordedLectureApiTests(ERPAPITestCase):
    VIDEO_ID = "dQw4w9WgXcQ"

    def setUp(self):
        super().setUp()
        self.assignment = TeachingAssignment.objects.create(
            section=self.campus.section,
            subject=self.campus.subject,
            faculty=self.campus.faculty,
        )
        self.lecture = RecordedLecture.objects.create(
            college=self.college,
            title="Pointers and arrays",
            description="Introductory recording",
            subject=self.campus.subject,
            semester=self.campus.semester,
            section=self.campus.section,
            video_id=self.VIDEO_ID,
            created_by=self.admin,
        )

    def payload(self, **overrides):
        data = {
            "title": "Linked lists",
            "description": "Part 1",
            "subject": self.campus.subject.id,
            "semester": self.campus.semester.id,
            "section": self.campus.section.id,
            "youtube_url": "https://www.youtube.com/watch?v=abcdefghijk",
        }
        data.update(overrides)
        return data

    def create_lecture(self, college, campus, section=None, subject=None, video_id="aaaaaaaaaaa", **extra):
        return RecordedLecture.objects.create(
            college=college,
            title=extra.get("title", "Lecture recording"),
            description=extra.get("description", ""),
            subject=subject or campus.subject,
            semester=campus.semester,
            section=section or campus.section,
            video_id=video_id,
            created_by=extra.get("created_by", self.admin),
        )

    def test_admin_create_stores_only_video_id_and_hides_raw_url(self):
        response = self.client.post("/api/recorded-lectures/", self.payload(), format="json")

        self.assertEqual(response.status_code, 201, response.data)
        lecture = RecordedLecture.objects.get(pk=response.data["id"])
        self.assertEqual(lecture.college, self.college)
        self.assertEqual(lecture.created_by, self.admin)
        self.assertEqual(lecture.video_id, "abcdefghijk")
        self.assertNotIn("youtube_url", response.data)
        self.assertEqual(
            response.data["embed_url"],
            "https://www.youtube-nocookie.com/embed/abcdefghijk?rel=0",
        )
        self.assertNotIn("youtube.com/watch", str(response.data))

    def test_create_rejects_non_youtube_url(self):
        response = self.client.post(
            "/api/recorded-lectures/",
            self.payload(youtube_url="https://example.com/video/123"),
            format="json",
        )

        self.assertEqual(response.status_code, 400, response.data)
        self.assertIn("youtube_url", response.data)
        self.assertEqual(RecordedLecture.objects.count(), 1)

    def test_create_requires_title(self):
        response = self.client.post(
            "/api/recorded-lectures/", self.payload(title="   "), format="json"
        )

        self.assertEqual(response.status_code, 400, response.data)
        self.assertIn("title", response.data)

    def test_create_rejects_section_and_subject_from_another_class(self):
        second_semester = Semester.objects.create(
            course=self.campus.course,
            academic_year=self.campus.academic_year,
            number=2,
        )
        second_section = Section.objects.create(
            semester=second_semester, name="S2", capacity=40
        )

        response = self.client.post(
            "/api/recorded-lectures/",
            self.payload(section=second_section.id),
            format="json",
        )
        self.assertEqual(response.status_code, 400, response.data)
        self.assertIn("section", response.data)

        second_subject = Subject.objects.create(
            course=self.campus.course,
            semester=second_semester,
            code="CS A202",
            name="Advanced Programming",
        )
        response = self.client.post(
            "/api/recorded-lectures/",
            self.payload(subject=second_subject.id),
            format="json",
        )
        self.assertEqual(response.status_code, 400, response.data)
        self.assertIn("subject", response.data)
        self.assertEqual(RecordedLecture.objects.count(), 1)

    def test_create_rejects_related_records_from_another_college(self):
        response = self.client.post(
            "/api/recorded-lectures/",
            self.payload(subject=self.other.subject.id),
            format="json",
        )

        self.assertEqual(response.status_code, 400, response.data)
        self.assertEqual(RecordedLecture.objects.count(), 1)

    def test_list_is_scoped_to_caller_college(self):
        other_lecture = self.create_lecture(
            self.other_college, self.other, video_id="bbbbbbbbbbb", created_by=self.other_admin
        )

        response = self.client.get("/api/recorded-lectures/")

        self.assertEqual(response.status_code, 200)
        ids = [row["id"] for row in response.data["results"]]
        self.assertIn(self.lecture.id, ids)
        self.assertNotIn(other_lecture.id, ids)

    def test_student_sees_only_lectures_for_their_section(self):
        other_section = Section.objects.create(
            semester=self.campus.semester, name="OTHER", capacity=30
        )
        other_lecture = self.create_lecture(
            self.college, self.campus, section=other_section, video_id="ccccccccccc"
        )
        other_college_lecture = self.create_lecture(
            self.other_college, self.other, video_id="ddddddddddd", created_by=self.other_admin
        )
        self.as_student()

        response = self.client.get("/api/recorded-lectures/")

        self.assertEqual(response.status_code, 200)
        ids = [row["id"] for row in response.data["results"]]
        self.assertEqual(ids, [self.lecture.id])
        self.assertNotIn(other_lecture.id, ids)
        self.assertNotIn(other_college_lecture.id, ids)

    def test_student_cannot_create_update_or_delete_lectures(self):
        self.as_student()

        self.assertEqual(
            self.client.post("/api/recorded-lectures/", self.payload(), format="json").status_code,
            403,
        )
        self.assertEqual(
            self.client.patch(
                f"/api/recorded-lectures/{self.lecture.id}/",
                {"title": "Changed"},
                format="json",
            ).status_code,
            403,
        )
        self.assertEqual(
            self.client.delete(f"/api/recorded-lectures/{self.lecture.id}/").status_code,
            403,
        )

    def test_faculty_can_create_for_assigned_subject_and_section(self):
        self.client.force_authenticate(self.campus.faculty_user)

        response = self.client.post("/api/recorded-lectures/", self.payload(), format="json")

        self.assertEqual(response.status_code, 201, response.data)
        lecture = RecordedLecture.objects.get(pk=response.data["id"])
        self.assertEqual(lecture.created_by, self.campus.faculty_user)

    def test_faculty_cannot_create_for_unassigned_section(self):
        other_section = Section.objects.create(
            semester=self.campus.semester, name="UNASSIGNED", capacity=30
        )
        self.client.force_authenticate(self.campus.faculty_user)

        response = self.client.post(
            "/api/recorded-lectures/",
            self.payload(section=other_section.id),
            format="json",
        )

        self.assertEqual(response.status_code, 400, response.data)
        self.assertIn("subject", response.data)

    def test_faculty_can_manage_only_their_own_lectures(self):
        own_lecture = self.create_lecture(
            self.college,
            self.campus,
            video_id="eeeeeeeeeee",
            created_by=self.campus.faculty_user,
        )
        self.client.force_authenticate(self.campus.faculty_user)

        own_update = self.client.patch(
            f"/api/recorded-lectures/{own_lecture.id}/",
            {"title": "Updated title"},
            format="json",
        )
        self.assertEqual(own_update.status_code, 200, own_update.data)

        other_update = self.client.patch(
            f"/api/recorded-lectures/{self.lecture.id}/",
            {"title": "Not allowed"},
            format="json",
        )
        self.assertEqual(other_update.status_code, 403, other_update.data)

        other_delete = self.client.delete(f"/api/recorded-lectures/{self.lecture.id}/")
        self.assertEqual(other_delete.status_code, 403, other_delete.data)

    def test_admin_can_update_and_delete_lectures(self):
        response = self.client.patch(
            f"/api/recorded-lectures/{self.lecture.id}/",
            {
                "title": "Updated title",
                "youtube_url": "https://youtu.be/zzzzzzzzzzz",
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200, response.data)
        self.lecture.refresh_from_db()
        self.assertEqual(self.lecture.title, "Updated title")
        self.assertEqual(self.lecture.video_id, "zzzzzzzzzzz")

        response = self.client.patch(
            f"/api/recorded-lectures/{self.lecture.id}/",
            {"description": "New description"},
            format="json",
        )
        self.assertEqual(response.status_code, 200, response.data)
        self.lecture.refresh_from_db()
        self.assertEqual(self.lecture.video_id, "zzzzzzzzzzz")

        response = self.client.delete(f"/api/recorded-lectures/{self.lecture.id}/")
        self.assertEqual(response.status_code, 204)
        self.assertFalse(RecordedLecture.objects.filter(pk=self.lecture.id).exists())

    def test_search_and_subject_filters(self):
        second_subject = Subject.objects.create(
            course=self.campus.course,
            semester=self.campus.semester,
            code="CS A102",
            name="Algorithms",
        )
        second_lecture = self.create_lecture(
            self.college,
            self.campus,
            subject=second_subject,
            video_id="fffffffffff",
            title="Sorting algorithms",
        )

        search_response = self.client.get("/api/recorded-lectures/", {"search": "sorting"})
        self.assertEqual(search_response.status_code, 200)
        self.assertEqual(
            [row["id"] for row in search_response.data["results"]],
            [second_lecture.id],
        )

        subject_response = self.client.get(
            "/api/recorded-lectures/", {"subject": self.campus.subject.id}
        )
        self.assertEqual(subject_response.status_code, 200)
        self.assertEqual(
            [row["id"] for row in subject_response.data["results"]],
            [self.lecture.id],
        )

    def test_subject_filter_options_are_scoped_for_students(self):
        other_section = Section.objects.create(
            semester=self.campus.semester, name="OTHER", capacity=30
        )
        second_subject = Subject.objects.create(
            course=self.campus.course,
            semester=self.campus.semester,
            code="CS A103",
            name="Networks",
        )
        self.create_lecture(
            self.college,
            self.campus,
            section=other_section,
            subject=second_subject,
            video_id="ggggggggggg",
        )
        self.as_student()

        response = self.client.get("/api/recorded-lectures/subjects/")

        self.assertEqual(response.status_code, 200)
        self.assertEqual([row["id"] for row in response.data], [self.campus.subject.id])
