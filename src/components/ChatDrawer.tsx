import { useEffect, useMemo, useRef, useState } from 'react';
import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import { Flag, Send, ShieldCheck, MessageSquare } from 'lucide-react';
import { ChatMessage, ChatRoom, ReportTargetType, UserPrivate, UserPublic } from '../types';
import { buildChatRoomId } from '../lib/api';
import { db } from '../lib/firebase';
import { Avatar } from './Avatar';

interface ChatViewProps {
  user: UserPrivate | null;
  teachers: UserPublic[];
  allUsers: UserPublic[];
  activePartner: UserPublic | null;
  onSelectPartner: (partner: UserPublic) => void;
  onSendNotificationPing: (recipientId: string, preview: string) => void;
  onReportTarget: (targetType: ReportTargetType, targetId: string, targetName: string) => void;
  onRequireAuth: () => void;
}

export function ChatView({
  user,
  teachers,
  allUsers,
  activePartner,
  onSelectPartner,
  onSendNotificationPing,
  onReportTarget,
  onRequireAuth,
}: ChatViewProps) {
  const [rooms, setRooms] = useState<ChatRoom[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [chatErr, setChatErr] = useState('');
  const endRef = useRef<HTMLDivElement>(null);

  // Listen to user's own chat rooms in real time
  useEffect(() => {
    if (!user) {
      setRooms([]);
      return;
    }
    const q = query(
      collection(db, 'chatRooms'),
      where('participantIds', 'array-contains', user.uid),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ChatRoom, 'id'>) }));
        setRooms(list);
      },
      () => {
        setRooms([]);
      },
    );
    return () => unsub();
  }, [user]);

  // Combine existing room partners (so teachers also see students who messaged them) + approved teachers
  const directory = useMemo(() => {
    const map = new Map<string, UserPublic>();
    for (const r of rooms) {
      const otherUid = r.participantIds.find((id) => id !== user?.uid);
      if (!otherUid) continue;
      const found = allUsers.find((u) => u.uid === otherUid);
      if (found) {
        map.set(otherUid, found);
      } else {
        map.set(otherUid, {
          uid: otherUid,
          displayName: r.participantNames?.[otherUid] || 'Foydalanuvchi',
          role: 'student',
          teacherApproved: false,
          grade: 8,
          points: 0,
          weeklyPoints: 0,
          streak: 0,
          tier: 'Bronza',
        });
      }
    }
    for (const t of teachers) {
      if (t.uid !== user?.uid && !map.has(t.uid)) {
        map.set(t.uid, t);
      }
    }
    return Array.from(map.values());
  }, [rooms, teachers, allUsers, user]);

  const selected =
    activePartner && activePartner.uid !== user?.uid
      ? activePartner
      : directory[0] || null;
  const roomId = user && selected ? buildChatRoomId(user.uid, selected.uid) : '';
  const currentRoom = rooms.find((r) => r.id === roomId) || null;

  // Listen to messages inside selected room in real time
  useEffect(() => {
    if (!user || !roomId) {
      setMessages([]);
      return;
    }
    const q = query(
      collection(db, 'chatRooms', roomId, 'messages'),
      orderBy('createdAt', 'asc'),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: ChatMessage[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            roomId: String(data.roomId || roomId),
            senderId: String(data.senderId || ''),
            senderName: String(data.senderName || ''),
            senderRole: data.senderRole || 'student',
            recipientId: String(data.recipientId || ''),
            text: String(data.text || ''),
            createdAt:
              typeof data.createdAt?.toDate === 'function'
                ? data.createdAt.toDate().toISOString()
                : String(data.createdAt || ''),
          };
        });
        setMessages(list);
      },
      () => {
        setMessages([]);
      },
    );
    return () => unsub();
  }, [user, roomId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  async function handleSend() {
    if (!user) {
      onRequireAuth();
      return;
    }
    if (user.blocked) {
      setChatErr('Hisobingiz admin tomonidan bloklangan.');
      return;
    }
    const text = draft.trim().slice(0, 1000);
    if (!selected || !roomId || !text) return;

    setSending(true);
    setChatErr('');
    try {
      const participants = [user.uid, selected.uid].sort();
      const batch = writeBatch(db);
      const roomRef = doc(db, 'chatRooms', roomId);
      const msgRef = doc(collection(db, 'chatRooms', roomId, 'messages'));
      const notifRef = doc(collection(db, 'notifications'));

      if (currentRoom) {
        batch.update(roomRef, {
          participantNames: {
            ...(currentRoom.participantNames || {}),
            [user.uid]: user.displayName,
            [selected.uid]: selected.displayName,
          },
          lastMessageText: text,
          lastMessageSenderId: user.uid,
          lastMessageAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(roomRef, {
          id: roomId,
          participantIds: participants,
          participantNames: {
            [user.uid]: user.displayName,
            [selected.uid]: selected.displayName,
          },
          hasReport: false,
          lastMessageText: text,
          lastMessageSenderId: user.uid,
          lastMessageAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      batch.set(msgRef, {
        roomId,
        senderId: user.uid,
        senderName: user.displayName,
        senderRole: user.role,
        recipientId: selected.uid,
        text,
        createdAt: serverTimestamp(),
      });

      batch.set(notifRef, {
        userId: selected.uid,
        title: `Yangi xabar: ${user.displayName}`,
        body: text.slice(0, 120),
        type: 'chat',
        read: false,
        createdAt: serverTimestamp(),
      });

      await batch.commit();
      setDraft('');
      onSendNotificationPing(selected.uid, text.slice(0, 80));
    } catch {
      setChatErr('Xabar yuborilmadi. Qayta urinib ko\'ring.');
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="space-y-6 pb-8">
      <div>
        <h1 className="font-display text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-white">
          O'qituvchi bilan bog'lanish
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 mt-1 flex items-center gap-1.5">
          <ShieldCheck className="w-4 h-4 text-emerald-600" />
          Telefon raqami va email yashirilgan · Suhbatni faqat ishtirokchilari ko'ra oladi
        </p>
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-stretch">
        {/* Teachers & Active Chats Directory */}
        <div className="lg:col-span-4 space-y-3">
          {directory.length === 0 ? (
            <div className="rounded-2xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 p-6 text-center text-sm text-slate-500">
              Hozircha suhbatdoshlar yo'q.
            </div>
          ) : (
            directory.map((t) => {
              const active = selected?.uid === t.uid;
              const partnerRoom = user ? rooms.find((r) => r.id === buildChatRoomId(user.uid, t.uid)) : undefined;
              return (
                <button
                  key={t.uid}
                  type="button"
                  onClick={() => onSelectPartner(t)}
                  className={`w-full rounded-2xl border p-4 flex items-center gap-3 text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-blue-50/70 dark:bg-blue-950/30 border-[#2563EB] dark:border-blue-500'
                      : 'bg-white dark:bg-[#131C31] border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <Avatar name={t.displayName} src={t.photoURL} size="md" />
                  <div className="min-w-0 flex-1">
                    <p className="font-display text-sm font-bold text-slate-900 dark:text-white truncate">
                      {t.displayName}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {partnerRoom?.lastMessageText ||
                        t.specialty ||
                        (t.role === 'teacher' ? "Matematika o'qituvchisi" : `${t.grade}-sinf o'quvchi`)}
                    </p>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Real-time Firestore Chat Window */}
        <div className="lg:col-span-8 rounded-3xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 flex flex-col min-h-[460px] overflow-hidden">
          {selected ? (
            <>
              <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar name={selected.displayName} src={selected.photoURL} size="md" />
                  <div className="min-w-0">
                    <h2 className="font-display text-base font-bold text-slate-900 dark:text-white truncate">
                      {selected.displayName}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {selected.role === 'teacher'
                        ? selected.specialty || "Matematika o'qituvchisi"
                        : `${selected.grade}-sinf o'quvchi`}
                    </p>
                  </div>
                </div>
                {user && (
                  <button
                    type="button"
                    onClick={() => onReportTarget('chat', roomId, `${selected.displayName} bilan suhbat`)}
                    className="min-h-[38px] px-3 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <Flag className="w-3.5 h-3.5" />
                    Shikoyat
                  </button>
                )}
              </div>

              <div className="flex-1 p-4 md:p-5 space-y-3 overflow-y-auto max-h-[380px]">
                {!user ? (
                  <div className="h-full flex flex-col items-center justify-center text-center gap-3 py-10">
                    <MessageSquare className="w-10 h-10 text-slate-300 dark:text-slate-600" />
                    <p className="text-sm text-slate-600 dark:text-slate-300 max-w-xs">
                      O'qituvchiga savol yuborish uchun tizimga kiring.
                    </p>
                    <button
                      type="button"
                      onClick={onRequireAuth}
                      className="min-h-[44px] px-5 rounded-xl bg-[#2563EB] text-white text-sm font-semibold cursor-pointer"
                    >
                      Kirish
                    </button>
                  </div>
                ) : messages.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center gap-2 py-10 text-slate-500 dark:text-slate-400">
                    <p className="text-sm font-medium">Suhbatni boshlang!</p>
                    <p className="text-xs max-w-xs">
                      Xavfsizlik uchun telefon raqam va email yozmang. Bu suhbat maxfiy — faqat ikkingiz ko'rasiz.
                    </p>
                  </div>
                ) : (
                  messages.map((m) => {
                    const isMe = m.senderId === user.uid;
                    return (
                      <div key={m.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                        <div
                          className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed space-y-1 ${
                            isMe
                              ? 'bg-[#2563EB] text-white rounded-br-sm'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white rounded-bl-sm'
                          }`}
                        >
                          <p className="whitespace-pre-line break-words">{m.text}</p>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={endRef} />
              </div>

              {user?.blocked ? (
                <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-rose-50 dark:bg-rose-950/30 text-xs text-rose-700 dark:text-rose-300">
                  Hisobingiz admin tomonidan bloklangan. Xabar yuborish cheklangan.
                </div>
              ) : (
                <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
                  {chatErr && <p className="text-xs text-rose-600 dark:text-rose-400">{chatErr}</p>}
                  <div className="flex gap-2.5">
                    <input
                      type="text"
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                      maxLength={1000}
                      placeholder="Xabar yozing (shaxsiy raqam yozmang)..."
                      className="flex-1 min-h-[46px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-4 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <button
                      type="button"
                      disabled={sending}
                      onClick={handleSend}
                      className="min-h-[46px] px-5 rounded-xl bg-[#2563EB] text-white font-semibold flex items-center gap-2 hover:bg-blue-700 disabled:opacity-60 cursor-pointer shrink-0"
                    >
                      <Send className="w-4 h-4" />
                      <span className="hidden sm:inline">Yuborish</span>
                    </button>
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="p-10 text-center text-sm text-slate-500">Suhbatdosh tanlanmagan.</div>
          )}
        </div>
      </div>
    </div>
  );
}
