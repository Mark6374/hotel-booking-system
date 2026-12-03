"""What guests ask the AI assistant, and how good the answers are.

 * Every answered question is saved in assistant_answer (db/14_assistant_stats.sql): the question, the answer,
   a topic and which tools were used. NO account, NO IP address: the admin sees WHAT is asked, not WHO asked.
 * The guest can press 👍 / 👎 under an answer (POST /api/assistant/feedback/). The answer id comes with a
   signed token, so only the browser that got the answer can rate it.
 * GET /api/admin/assistant-stats/?days=30 (admin only): topics, most frequent questions, ratings and the
   answers that got 👎 - that is where the assistant needs better hotel facts or nearby places.
 * Old rows: python manage.py prune_assistant_log --days 180
"""
import datetime
import re
from collections import Counter

from django.core import signing
from django.db import models
from django.db.models import Count, Q
from rest_framework import serializers, status
from rest_framework.response import Response
from rest_framework.throttling import SimpleRateThrottle
from rest_framework.views import APIView

from .roles import IsAdmin

UP, DOWN = 1, -1
FEEDBACK_SALT = 'booking.assistant.feedback'
FEEDBACK_MAX_AGE = 7 * 24 * 3600
MAX_QUESTION = 500
MAX_REPLY = 2000


def _now():
    return datetime.datetime.now().replace(microsecond=0)


class AssistantAnswer(models.Model):
    answer_id = models.AutoField(primary_key=True)
    created_at = models.DateTimeField(default=_now)
    question = models.CharField(max_length=MAX_QUESTION)
    reply = models.CharField(max_length=MAX_REPLY)
    topic = models.CharField(max_length=20)
    lang = models.CharField(max_length=2, default='en')
    tools = models.CharField(max_length=100, blank=True, default='')     # comma separated tool names
    rating = models.SmallIntegerField(null=True, blank=True)              # 1 = 👍, -1 = 👎, NULL = not rated
    rated_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        managed = False
        db_table = 'assistant_answer'
        ordering = ('-created_at', '-answer_id')
        constraints = [models.CheckConstraint(condition=Q(rating__in=(UP, DOWN)) | Q(rating__isnull=True),
                                              name='chk_assistant_rating')]

    def __str__(self):
        return '#%s %s' % (self.answer_id, self.topic)


# ---------------------------------------------------------------- topic of a question

TOPICS = ('availability', 'prices', 'cancellation', 'booking', 'checkin', 'location', 'neighborhood',
          'rooms', 'hotel', 'other')

# word stems in Russian, Kazakh and English; the first topic that matches wins
KEYWORDS = [
    ('hotel', r'парковк|паркинг|wi-?fi|вай-?фай|интернет|завтрак|трансфер|тұрақ|таңғы ас|parking|breakfast|internet'),
    ('neighborhood', r'кафе|кофе|ресторан|поесть|\bеда\b|рядом|поблизост|недалеко|транспорт|метро|автобус|такси|'
                     r'аэропорт|вокзал|достопримечат|музей|\bпарк[аеу]?\b|погулять|магазин|супермаркет|рынок|базар|аптек|'
                     r'банкомат|обмен|дәмхана|мейрамхана|тамақ|жақын|көлік|әуежай|дүкен|дәріхана|'
                     r'cafe|coffee|restaurant|\beat\b|food|nearby|\bnear\b|around|transport|metro|subway|\bbus\b|taxi|airport|'
                     r'station|sight|museum|\bparks?\b|walk|shop|supermarket|market|pharmacy|\batm\b|exchange'),
    ('cancellation', r'отмен|возврат|вернуть|бас тарт|қайтар|cancel|refund'),
    ('checkin', r'заезд|выезд|засел|check.?in|check.?out|кіру|шығу|ранн|поздн|early|late'),
    ('prices', r'цен|стоим|сколько стоит|дорог|дешев|баға|қанша|price|cost|how much|cheap|expensive'),
    ('booking', r'брон|оплат|карт|перевод|брондау|төле|book|pay|card|transfer|deposit'),
    ('location', r'адрес|где наход|как добраться|как доехать|мекенжай|қайда|address|where is|location|get there|'
                 r'directions'),
    ('availability', r'свобод|наличи|бос|available|availability|free room|vacan'),
    ('rooms', r'номер|комнат|кроват|душ|ванн|\bвид\b|\bстол(?:а|ом|е|ы|ик|ом)?\b|бөлме|төсек|room|bed|shower|bath|view|desk|suite|deluxe'),
]
KEYWORDS = [(topic, re.compile(rx, re.IGNORECASE)) for topic, rx in KEYWORDS]


def classify(question, tools):
    """A short topic for the admin statistics, from the tools the model used and the words of the question."""
    tools = set(tools or [])
    if 'get_nearby_places' in tools:
        return 'neighborhood'
    if 'search_rooms' in tools:
        return 'availability'
    for topic, rx in KEYWORDS:
        if rx.search(question or ''):
            return topic
    if 'list_room_types' in tools:
        return 'rooms'
    if 'get_hotel_info' in tools:
        return 'hotel'
    return 'other'


KAZAKH = re.compile(r'[әғқңөұүһі]', re.IGNORECASE)
CYRILLIC = re.compile(r'[а-яё]', re.IGNORECASE)


def guess_lang(text):
    if KAZAKH.search(text or ''):
        return 'kk'
    if CYRILLIC.search(text or ''):
        return 'ru'
    return 'en'


def log_answer(question, reply, tools):
    """Saves one answered question. Returns (answer_id, feedback token)."""
    row = AssistantAnswer.objects.create(
        question=question[:MAX_QUESTION], reply=reply[:MAX_REPLY], topic=classify(question, tools),
        lang=guess_lang(question), tools=','.join(sorted(set(tools or [])))[:100])
    return row.answer_id, signing.dumps(row.answer_id, salt=FEEDBACK_SALT)


def prune(days):
    """Deletes questions older than `days` days. Returns how many."""
    edge = _now() - datetime.timedelta(days=days)
    return AssistantAnswer.objects.filter(created_at__lt=edge).delete()[0]


# ---------------------------------------------------------------- 👍 / 👎

class FeedbackThrottle(SimpleRateThrottle):
    scope = 'assistant_feedback'

    def get_cache_key(self, request, view):
        return self.cache_format % {'scope': self.scope, 'ident': self.get_ident(request)}


class FeedbackSerializer(serializers.Serializer):
    answer_id = serializers.IntegerField()
    token = serializers.CharField(max_length=200)
    rating = serializers.ChoiceField(choices=['up', 'down', 'none'])


class AssistantFeedbackView(APIView):
    """POST {"answer_id": 12, "token": "...", "rating": "up" | "down" | "none"}  (no login needed).
    Pressing again changes the rating; "none" takes it back."""
    throttle_classes = [FeedbackThrottle]

    def post(self, request):
        s = FeedbackSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        d = s.validated_data
        try:
            signed_id = signing.loads(d['token'], salt=FEEDBACK_SALT, max_age=FEEDBACK_MAX_AGE)
        except signing.BadSignature:
            signed_id = None
        if signed_id != d['answer_id']:
            return Response({'detail': 'This answer can no longer be rated.'}, status=status.HTTP_403_FORBIDDEN)
        value = {'up': UP, 'down': DOWN, 'none': None}[d['rating']]
        n = AssistantAnswer.objects.filter(pk=d['answer_id']).update(
            rating=value, rated_at=_now() if value else None)
        if not n:
            return Response({'detail': 'This answer can no longer be rated.'}, status=status.HTTP_404_NOT_FOUND)
        return Response({'answer_id': d['answer_id'], 'rating': d['rating']})


# ---------------------------------------------------------------- admin statistics

def normalize(question):
    """'Где  находится отель?!' -> 'где находится отель' (to count the same question asked again)."""
    text = re.sub(r'[^\w\s]', ' ', (question or '').lower())
    return re.sub(r'\s+', ' ', text).strip()[:120]


class AssistantStatsView(APIView):
    """GET /api/admin/assistant-stats/?days=30   (days=0: all time)"""
    permission_classes = [IsAdmin]

    def get(self, request):
        try:
            days = max(0, min(int(request.query_params.get('days', 30)), 3650))
        except ValueError:
            days = 30
        qs = AssistantAnswer.objects.all()
        if days:
            qs = qs.filter(created_at__gte=_now() - datetime.timedelta(days=days))

        totals = qs.aggregate(total=Count('answer_id'), up=Count('answer_id', filter=Q(rating=UP)),
                              down=Count('answer_id', filter=Q(rating=DOWN)))
        by_topic = {row['topic']: row for row in qs.values('topic').annotate(
            count=Count('answer_id'), up=Count('answer_id', filter=Q(rating=UP)),
            down=Count('answer_id', filter=Q(rating=DOWN)))}
        topics = sorted(({'topic': t, 'count': r['count'], 'up': r['up'], 'down': r['down']}
                         for t, r in by_topic.items()), key=lambda r: -r['count'])

        recent = list(qs.order_by('-created_at').values_list('question', 'created_at')[:5000])
        counter, sample = Counter(), {}
        for question, _ in recent:
            key = normalize(question)
            if key:
                counter[key] += 1
                sample.setdefault(key, question)          # the newest wording of that question
        top = [{'question': sample[k], 'count': n} for k, n in counter.most_common(10)]

        per_day = Counter(created.date().isoformat() for _, created in recent)
        disliked = [{
            'answer_id': a.answer_id, 'created_at': a.created_at.isoformat(), 'topic': a.topic, 'lang': a.lang,
            'question': a.question, 'reply': a.reply,
        } for a in qs.filter(rating=DOWN).order_by('-rated_at', '-answer_id')[:30]]

        return Response({
            'days': days,
            'total': totals['total'], 'rated': totals['up'] + totals['down'],
            'up': totals['up'], 'down': totals['down'],
            'topics': topics,
            'top_questions': top,
            'per_day': [{'date': d, 'count': per_day[d]} for d in sorted(per_day)],
            'disliked': disliked,
        })
