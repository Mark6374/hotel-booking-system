"""Favourite rooms: the heart on a room card. A logged-in guest saves a room type and finds it again later
(on any device) in "My account -> Favourites". Visitors keep hearts in the browser; the site sends them
here after login.  Table: db/13_favorites.sql.

  GET    /api/favorites/            {"room_type_ids": [2, 3]}
  PUT    /api/favorites/<type_id>/  save (saving twice is fine)
  DELETE /api/favorites/<type_id>/  remove (removing a missing one is fine)
"""
import datetime

from django.db import IntegrityError, models
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Guest, RoomType
from .roles import IsActiveAccount

MAX_FAVORITES = 50


def _now():
    return datetime.datetime.now().replace(microsecond=0)


class FavoriteRoomType(models.Model):
    favorite_id = models.AutoField(primary_key=True)
    # DO_NOTHING: MySQL itself deletes the rows (ON DELETE CASCADE in db/13). Django must not touch this
    # table when a guest or room type is deleted, so nothing breaks where db/13 has not been run yet.
    guest = models.ForeignKey(Guest, db_column='guest_id', on_delete=models.DO_NOTHING, related_name='favorites')
    room_type = models.ForeignKey(RoomType, db_column='room_type_id', on_delete=models.DO_NOTHING)
    created_at = models.DateTimeField(default=_now)

    class Meta:
        managed = False
        db_table = 'favorite_room_type'
        ordering = ('-created_at', '-favorite_id')
        constraints = [models.UniqueConstraint(fields=['guest', 'room_type'], name='uq_favorite_guest_type')]

    def __str__(self):
        return 'Guest %s likes room type %s' % (self.guest_id, self.room_type_id)


def ids_of(guest):
    return list(FavoriteRoomType.objects.filter(guest_id=guest.guest_id).values_list('room_type_id', flat=True))


class FavoriteListView(APIView):
    permission_classes = [IsActiveAccount]

    def get(self, request):
        return Response({'room_type_ids': ids_of(request.user)})


class FavoriteDetailView(APIView):
    permission_classes = [IsActiveAccount]

    def put(self, request, type_id):
        if not RoomType.objects.filter(pk=type_id).exists():
            return Response({'detail': 'Room type not found.'}, status=status.HTTP_404_NOT_FOUND)
        mine = FavoriteRoomType.objects.filter(guest_id=request.user.guest_id)
        if not mine.filter(room_type_id=type_id).exists():
            if mine.count() >= MAX_FAVORITES:
                return Response({'detail': 'You can save at most %d favourites.' % MAX_FAVORITES},
                                status=status.HTTP_400_BAD_REQUEST)
            try:
                FavoriteRoomType.objects.create(guest_id=request.user.guest_id, room_type_id=type_id)
            except IntegrityError:            # the same heart pressed twice at once: already saved
                pass
        return Response({'room_type_ids': ids_of(request.user)})

    def delete(self, request, type_id):
        FavoriteRoomType.objects.filter(guest_id=request.user.guest_id, room_type_id=type_id).delete()
        return Response({'room_type_ids': ids_of(request.user)})
