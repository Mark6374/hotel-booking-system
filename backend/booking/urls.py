from django.urls import path

from . import assistant, assistant_stats, favorites, views

urlpatterns = [
    path('auth/register/', views.RegisterView.as_view()),
    path('auth/login/', views.LoginView.as_view()),
    path('auth/me/', views.MeView.as_view()),
    path('guests/', views.GuestListView.as_view()),
    path('room-types/', views.RoomTypeListView.as_view()),
    path('rooms/', views.RoomListView.as_view()),
    path('bookings/', views.BookingListView.as_view()),
    path('booking-rooms/', views.BookingRoomListView.as_view()),
    path('payments/', views.PaymentListView.as_view()),
    path('assistant/', assistant.AssistantView.as_view()),   # AI assistant for guests (AI_ASSISTANT.md)
    path('assistant/feedback/', assistant_stats.AssistantFeedbackView.as_view()),        # 👍 / 👎 under an answer
    path('admin/assistant-stats/', assistant_stats.AssistantStatsView.as_view()),        # what guests ask (admin)
    path('favorites/', favorites.FavoriteListView.as_view()),                            # hearts on room cards
    path('favorites/<int:type_id>/', favorites.FavoriteDetailView.as_view()),
]
