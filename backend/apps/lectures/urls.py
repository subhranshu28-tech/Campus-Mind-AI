from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import RecordedLectureViewSet

router = DefaultRouter()
router.register("recorded-lectures", RecordedLectureViewSet, basename="recorded-lecture")

urlpatterns = [path("", include(router.urls))]
