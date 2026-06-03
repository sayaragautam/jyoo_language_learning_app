from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from .models import Lesson, PracticeGame
from .serializers import LessonSerializer, PracticeGameSerializer


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def lesson_list(_request):
    lessons = Lesson.objects.filter(is_active=True).prefetch_related("questions")
    return Response({"lessons": LessonSerializer(lessons, many=True).data})


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def practice_game_list(_request):
    games = PracticeGame.objects.filter(is_active=True).prefetch_related("pairs")
    return Response({"practice_games": PracticeGameSerializer(games, many=True).data})
