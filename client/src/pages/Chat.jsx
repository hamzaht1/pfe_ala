import { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';

import Icon from '../components/layout/Icon.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import {
  createConversation,
  deleteConversation,
  fetchConversations,
  fetchMessages,
  selectActiveConversationId,
  selectChatError,
  selectConversations,
  selectConversationsStatus,
  selectMessages,
  selectMessagesStatus,
  selectSendStatus,
  sendMessage,
  setActiveConversation,
} from '../features/chat/chatSlice.js';
import usePageTitle from '../lib/usePageTitle.js';

const MAX_FILES = 4;
const MAX_FILE_BYTES = 20 * 1024 * 1024;

export default function Chat() {
  usePageTitle('Chat IA');
  const dispatch = useDispatch();
  const conversations = useSelector(selectConversations);
  const convStatus = useSelector(selectConversationsStatus);
  const activeId = useSelector(selectActiveConversationId);
  const messages = useSelector(selectMessages);
  const messagesStatus = useSelector(selectMessagesStatus);
  const sendStatus = useSelector(selectSendStatus);
  const chatError = useSelector(selectChatError);

  // Charger les conv au mount
  useEffect(() => {
    if (convStatus === 'idle') dispatch(fetchConversations());
  }, [dispatch, convStatus]);

  // Charger les messages quand activeId change
  useEffect(() => {
    if (activeId) dispatch(fetchMessages(activeId));
  }, [dispatch, activeId]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-4 h-[calc(100vh-9rem)]">
      <ConversationsSidebar
        conversations={conversations}
        activeId={activeId}
        onSelect={(id) => dispatch(setActiveConversation(id))}
        onNew={() => dispatch(createConversation())}
        onDelete={(id) => {
          if (window.confirm('Supprimer cette conversation ?')) {
            dispatch(deleteConversation(id));
          }
        }}
      />
      <ChatThread
        activeId={activeId}
        messages={messages}
        messagesStatus={messagesStatus}
        sendStatus={sendStatus}
        chatError={chatError}
        onSend={(content, files) =>
          dispatch(sendMessage({ conversationId: activeId, content, files }))
        }
        onCreate={() => dispatch(createConversation())}
      />
    </div>
  );
}

function ConversationsSidebar({ conversations, activeId, onSelect, onNew, onDelete }) {
  return (
    <aside className="card p-3 flex flex-col min-h-0">
      <button type="button" onClick={onNew} className="btn-primary w-full mb-3">
        <Icon name="plus" size={16} />
        Nouvelle conversation
      </button>

      <div className="flex-1 overflow-y-auto -mx-1">
        {conversations.length === 0 ? (
          <p className="text-xs text-ink-400 italic px-2 py-4 text-center">
            Aucune conversation pour l'instant.
          </p>
        ) : (
          <ul className="space-y-1">
            {conversations.map((c) => (
              <li
                key={c._id}
                className={`group flex items-center gap-1 rounded-md px-1 ${
                  activeId === c._id ? 'bg-brand-500/10' : 'hover:bg-ink-50'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelect(c._id)}
                  className={`flex-1 min-w-0 text-left px-2 py-2 text-sm truncate ${
                    activeId === c._id
                      ? 'text-brand-700 font-medium'
                      : 'text-ink-700'
                  }`}
                >
                  {c.title}
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(c._id)}
                  className="opacity-0 group-hover:opacity-100 p-1.5 text-ink-400 hover:text-danger-600 transition"
                  title="Supprimer"
                  aria-label="Supprimer la conversation"
                >
                  <Icon name="trash" size={14} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </aside>
  );
}

function ChatThread({
  activeId,
  messages,
  messagesStatus,
  sendStatus,
  chatError,
  onSend,
  onCreate,
}) {
  const scrollRef = useRef(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo({
        top: scrollRef.current.scrollHeight,
        behavior: 'smooth',
      });
    }
  }, [messages, sendStatus]);

  if (!activeId) {
    return (
      <div className="card flex items-center justify-center">
        <EmptyState
          icon="🤖"
          title="Pose ta question à l'assistant IA"
          description="Crée une conversation pour démarrer. Tu peux joindre des images ou des PDF."
          action={
            <button type="button" onClick={onCreate} className="btn-primary">
              <Icon name="plus" size={16} />
              Nouvelle conversation
            </button>
          }
        />
      </div>
    );
  }

  return (
    <section className="card flex flex-col min-h-0">
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-6 space-y-4">
        {messagesStatus === 'loading' && (
          <p className="text-sm text-ink-500">Chargement…</p>
        )}
        {messagesStatus === 'ok' && messages.length === 0 && (
          <div className="text-center py-12">
            <p className="text-3xl mb-2">💬</p>
            <p className="text-sm text-ink-500">
              Première question ? Demande tout ce que tu veux.
            </p>
            <ul className="mt-4 inline-block text-left text-xs text-ink-500 space-y-1">
              <li>• « Explique-moi la lecture d'un schéma ISO 1219 »</li>
              <li>• « Voici une photo, qu'est-ce qui ne va pas ? » + image</li>
              <li>• « Résume-moi ce PDF » + fichier joint</li>
            </ul>
          </div>
        )}
        {messages.map((m) => (
          <MessageBubble key={m._id} message={m} />
        ))}
        {sendStatus === 'loading' && <TypingBubble />}
      </div>

      <Composer
        disabled={sendStatus === 'loading'}
        error={chatError}
        onSend={onSend}
      />
    </section>
  );
}

function MessageBubble({ message }) {
  const isUser = message.role === 'user';
  return (
    <div
      className={`flex gap-3 ${isUser ? 'flex-row-reverse' : 'flex-row'}`}
    >
      <div
        className={`shrink-0 w-9 h-9 rounded-full flex items-center justify-center text-sm font-semibold ${
          isUser
            ? 'bg-gradient-to-br from-brand-400 to-brand-600 text-white'
            : 'bg-ink-100 text-ink-700'
        }`}
        aria-hidden
      >
        {isUser ? '👤' : '🤖'}
      </div>
      <div className={`max-w-[85%] ${isUser ? 'text-right' : ''}`}>
        <div
          className={`inline-block text-left px-4 py-2.5 rounded-md whitespace-pre-wrap break-words ${
            isUser
              ? 'bg-brand-500 text-white rounded-tr-sm'
              : 'bg-ink-100 text-ink-800 rounded-tl-sm'
          }`}
        >
          {message.content || <span className="opacity-60 italic">(vide)</span>}
        </div>
        {message.attachments?.length > 0 && (
          <div className="flex flex-wrap gap-2 mt-2 justify-start">
            {message.attachments.map((a, i) => (
              <Attachment key={i} attachment={a} />
            ))}
          </div>
        )}
        {!isUser && message.fallbackUsed && (
          <p className="text-[10px] text-ink-400 mt-1">via {message.provider}</p>
        )}
      </div>
    </div>
  );
}

function Attachment({ attachment }) {
  const url = attachment.cloudinary?.secureUrl || attachment.cloudinary?.url;
  if (attachment.type === 'image' && url) {
    return (
      <a
        href={url}
        target="_blank"
        rel="noreferrer"
        className="block rounded-md overflow-hidden border border-ink-200 hover:border-brand-500 transition"
      >
        <img
          src={url}
          alt={attachment.filename || ''}
          className="max-h-40 max-w-[200px] object-cover"
        />
      </a>
    );
  }
  if (attachment.type === 'pdf' && url) {
    return (
      <a
        href={url}
        target="_blank"
        rel="noreferrer"
        className="flex items-center gap-2 px-3 py-2 rounded-md border border-ink-200 hover:border-brand-500 bg-card text-xs text-ink-700 transition max-w-[220px]"
      >
        <Icon name="pdf" size={18} className="text-danger-500 shrink-0" />
        <span className="truncate">{attachment.filename || 'document.pdf'}</span>
      </a>
    );
  }
  return null;
}

function TypingBubble() {
  return (
    <div className="flex gap-3">
      <div className="shrink-0 w-9 h-9 rounded-full bg-ink-100 flex items-center justify-center" aria-hidden>
        🤖
      </div>
      <div className="px-4 py-3 rounded-md bg-ink-100 inline-flex gap-1">
        <span className="w-1.5 h-1.5 bg-ink-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
        <span className="w-1.5 h-1.5 bg-ink-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
        <span className="w-1.5 h-1.5 bg-ink-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
      </div>
    </div>
  );
}

function Composer({ disabled, error, onSend }) {
  const [content, setContent] = useState('');
  const [files, setFiles] = useState([]);
  const fileInputRef = useRef(null);

  const handleAddFiles = (newFiles) => {
    const valid = [];
    for (const f of newFiles) {
      if (f.size > MAX_FILE_BYTES) {
        alert(`«${f.name}» trop volumineux (max 20 MB)`);
        continue;
      }
      valid.push(f);
    }
    setFiles((prev) => [...prev, ...valid].slice(0, MAX_FILES));
  };

  const removeFile = (idx) => setFiles((prev) => prev.filter((_, i) => i !== idx));

  const submit = (e) => {
    e.preventDefault();
    if (disabled) return;
    if (!content.trim() && files.length === 0) return;
    onSend(content.trim(), files);
    setContent('');
    setFiles([]);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submit(e);
    }
  };

  return (
    <form
      onSubmit={submit}
      className="border-t border-ink-200 p-3 space-y-2"
    >
      {error && (
        <div className="text-xs text-danger-600 bg-danger-50 border border-danger-100 rounded-md p-2">
          {error}
        </div>
      )}

      {files.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {files.map((f, i) => (
            <div
              key={i}
              className="flex items-center gap-2 bg-ink-50 border border-ink-200 rounded-md px-2 py-1 text-xs text-ink-700"
            >
              <Icon
                name={f.type.startsWith('image/') ? 'image' : 'pdf'}
                size={14}
                className={f.type.startsWith('image/') ? 'text-info-500' : 'text-danger-500'}
              />
              <span className="truncate max-w-[120px]">{f.name}</span>
              <button
                type="button"
                onClick={() => removeFile(i)}
                className="text-ink-400 hover:text-danger-600"
                aria-label="Retirer"
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="flex items-end gap-2">
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={disabled || files.length >= MAX_FILES}
          className="w-10 h-10 rounded-md border border-ink-200 hover:border-brand-500 hover:bg-ink-50 flex items-center justify-center text-ink-500 hover:text-brand-600 disabled:opacity-40 transition"
          title="Joindre image ou PDF"
          aria-label="Joindre un fichier"
        >
          <Icon name="paperclip" size={18} />
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*,application/pdf"
          multiple
          className="hidden"
          onChange={(e) => {
            handleAddFiles(Array.from(e.target.files || []));
            e.target.value = '';
          }}
        />

        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          onKeyDown={handleKeyDown}
          rows={1}
          placeholder="Pose ta question… (Shift+Entrée = nouvelle ligne)"
          disabled={disabled}
          className="input flex-1 resize-none max-h-32"
          style={{ minHeight: '40px' }}
        />

        <button
          type="submit"
          disabled={disabled || (!content.trim() && files.length === 0)}
          className="btn-primary !px-3 !py-2 h-10"
          aria-label="Envoyer"
        >
          <Icon name="send" size={18} />
        </button>
      </div>
    </form>
  );
}
