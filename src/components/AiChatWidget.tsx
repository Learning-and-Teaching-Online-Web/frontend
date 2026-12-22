import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import type { KeyboardEvent } from 'react';
import { Bot, Loader2, Send, X } from 'lucide-react';
import advisorApi from '../services/advisorApi';
import authStorage from '../utils/authStorage';
import type { AdvisorChatMessage, AdvisorChatRequest, AdvisorQuickReply, AdvisorSlots } from '../types/advisor.types';
import {
  ADVISOR_BASIC_MODE_LABEL,
  ADVISOR_MESSAGE_MAX_LENGTH,
  ADVISOR_WELCOME_MESSAGE,
  DEFAULT_ADVISOR_SLOTS,
  buildChatRequest,
  createAdvisorMessageId,
  extractLastCardIds,
  formatRateLimitMessage,
  getRetryAfterSeconds,
  getStarterReplies,
  normalizeViewerRole,
  shouldShowAdvisorWidget,
  isAdvisorMessageValid,
  isRateLimitError,
  loadAdvisorSession,
  saveAdvisorSession,
  shouldSubmitOnKey,
  shouldShowCards,
  toAssistantMessage,
  toFriendlyAdvisorError
} from './advisorChat.helpers';
import AdvisorCards from './advisor/AdvisorCards';
import { buildDraftFromSlots, type ClassRequestDraft } from '../utils/classRequestDraft';
import ChatMarkdown from './advisor/ChatMarkdown';
import '../styles/AiChatWidget.css';

/** Giao diện thuần (không tự giữ state) để dễ kiểm thử. */
export interface AiChatWidgetViewProps {
  isOpen: boolean;
  isLoading: boolean;
  messages: AdvisorChatMessage[];
  quickReplies: AdvisorQuickReply[];
  input: string;
  error?: string | null;
  /** Bản nháp yêu cầu mở lớp, gắn vào thẻ "mở form". */
  requestDraft?: ClassRequestDraft;
  /** > 0: đang bị giới hạn tốc độ (429) ➜ khóa gửi và hiện đếm ngược. */
  retryAfterSeconds?: number;
  /** Có yêu cầu thất bại có thể gửi lại (lỗi mạng...). */
  canRetry?: boolean;
  onRetry?: () => void;
  onToggle: () => void;
  onInputChange: (value: string) => void;
  onSend: () => void;
  onQuickReply: (reply: AdvisorQuickReply) => void;
}

export function AiChatWidgetView({
  isOpen,
  isLoading,
  messages,
  quickReplies,
  input,
  error,
  requestDraft,
  retryAfterSeconds = 0,
  canRetry = false,
  onRetry,
  onToggle,
  onInputChange,
  onSend,
  onQuickReply
}: AiChatWidgetViewProps) {
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const node = listRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [messages, isLoading, isOpen]);

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (shouldSubmitOnKey({ key: event.key, shiftKey: event.shiftKey, isComposing: event.nativeEvent.isComposing })) {
      event.preventDefault();
      onSend();
    }
  };

  const rateLimited = retryAfterSeconds > 0;
  const locked = isLoading || rateLimited;
  const canSend = !locked && isAdvisorMessageValid(input);

  return (
    <div className="ai-chat-widget">
      {isOpen && (
        <section className="ai-chat-window" role="dialog" aria-label="Trợ lý tư vấn khóa học">
          <header className="ai-chat-header">
            <div className="ai-chat-header-title">
              <Bot size={20} aria-hidden="true" />
              <span>Trợ lý NovaLearn</span>
            </div>
            <button type="button" className="ai-chat-close" onClick={onToggle} aria-label="Đóng trợ lý">
              <X size={18} aria-hidden="true" />
            </button>
          </header>

          <div className="ai-chat-messages" ref={listRef} aria-live="polite">
            {messages.map((message) => (
              <div
                key={message.id}
                className={`ai-chat-message ai-chat-message-${message.role}${message.isError ? ' ai-chat-message-error' : ''}${message.confidence === 'LOW' ? ' ai-chat-message-clarify' : ''}`}
              >
                {message.role === 'assistant' && !message.isError ? <ChatMarkdown content={message.content} /> : message.content}
                {message.cards && shouldShowCards(message) && (
                  <AdvisorCards
                    cards={message.cards}
                    requestDraft={requestDraft}
                    confidence={message.confidence}
                  />
                )}
                {message.basicMode && <div className="ai-chat-basic-mode">{ADVISOR_BASIC_MODE_LABEL}</div>}
              </div>
            ))}
            {isLoading && (
              <div className="ai-chat-message ai-chat-message-assistant ai-chat-loading" role="status">
                <Loader2 size={16} className="ai-chat-spinner" aria-hidden="true" />
                <span>Đang soạn câu trả lời...</span>
              </div>
            )}
          </div>

          {(rateLimited || error) && (
            <div className="ai-chat-error" role="alert">
              <span>{rateLimited ? formatRateLimitMessage(retryAfterSeconds) : error}</span>
              {!rateLimited && canRetry && onRetry && (
                <button type="button" className="ai-chat-retry" onClick={onRetry} disabled={isLoading}>
                  Thử lại
                </button>
              )}
            </div>
          )}

          {quickReplies.length > 0 && (
            <div className="ai-chat-quick-replies">
              {quickReplies.map((reply) => (
                <button
                  key={`${reply.label}-${reply.message}`}
                  type="button"
                  className="ai-chat-quick-reply"
                  disabled={locked}
                  onClick={() => onQuickReply(reply)}
                >
                  {reply.label}
                </button>
              ))}
            </div>
          )}

          <form
            className="ai-chat-input-row"
            onSubmit={(event) => {
              event.preventDefault();
              if (canSend) onSend();
            }}
          >
            <textarea
              className="ai-chat-input"
              rows={1}
              value={input}
              maxLength={ADVISOR_MESSAGE_MAX_LENGTH}
              placeholder="Nhập câu hỏi của bạn..."
              onChange={(event) => onInputChange(event.target.value)}
              onKeyDown={handleKeyDown}
              aria-label="Nhập câu hỏi"
            />
            <button type="submit" className="ai-chat-send" disabled={!canSend} aria-label="Gửi">
              {isLoading ? <Loader2 size={18} className="ai-chat-spinner" aria-hidden="true" /> : <Send size={18} aria-hidden="true" />}
            </button>
          </form>
        </section>
      )}

      <button
        type="button"
        className="ai-chat-fab"
        onClick={onToggle}
        aria-label={isOpen ? 'Đóng trợ lý tư vấn' : 'Mở trợ lý tư vấn'}
        aria-expanded={isOpen}
      >
        {isOpen ? <X size={24} aria-hidden="true" /> : <Bot size={26} aria-hidden="true" />}
      </button>
    </div>
  );
}

function buildInitialMessages(): AdvisorChatMessage[] {
  return [{ id: 'welcome', role: 'assistant', content: ADVISOR_WELCOME_MESSAGE }];
}

/** Widget đầy đủ: giữ state, gọi API tư vấn, lưu/khôi phục phiên bằng sessionStorage. */
export default function AiChatWidget() {
  const { pathname } = useLocation();
  const role = normalizeViewerRole(authStorage.getUserRole());
  const [stored] = useState(() => {
    const session = loadAdvisorSession();
    // Không dùng lại phiên của người khác (đã đăng xuất/đổi tài khoản).
    return session && (session.role ?? 'guest') === role ? session : null;
  });
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [input, setInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [messages, setMessages] = useState<AdvisorChatMessage[]>(
    stored && stored.messages.length > 0 ? stored.messages : buildInitialMessages()
  );
  const [slots, setSlots] = useState<AdvisorSlots>(stored?.slots ?? { ...DEFAULT_ADVISOR_SLOTS });
  const [sessionId, setSessionId] = useState<string | undefined>(stored?.sessionId);
  const [lastCardIds, setLastCardIds] = useState<string[]>(stored?.lastCardIds ?? []);
  const [quickReplies, setQuickReplies] = useState<AdvisorQuickReply[]>(
    stored && stored.messages.length > 0
      ? (stored.messages[stored.messages.length - 1].quickReplies ?? (stored.messages.length <= 1 ? getStarterReplies(role) : []))
      : getStarterReplies(role)
  );

  useEffect(() => {
    saveAdvisorSession({ sessionId, slots, messages, lastCardIds, role });
  }, [sessionId, slots, messages, lastCardIds, role]);

  // Đăng nhập/đăng xuất/đổi vai trò khi đang mở trang ➜ bắt đầu cuộc trò chuyện mới, gợi ý theo vai trò mới.
  const previousRole = useRef(role);
  useEffect(() => {
    if (previousRole.current === role) return;
    previousRole.current = role;
    setMessages(buildInitialMessages());
    setSlots({ ...DEFAULT_ADVISOR_SLOTS });
    setSessionId(undefined);
    setLastCardIds([]);
    setQuickReplies(getStarterReplies(role));
    setInput('');
    setError(null);
    setFailedRequest(null);
    setRetryAfterSeconds(0);
  }, [role]);

  const [retryAfterSeconds, setRetryAfterSeconds] = useState(0);
  const [failedRequest, setFailedRequest] = useState<AdvisorChatRequest | null>(null);
  const inFlightChatRef = useRef(false);

  useEffect(() => {
    if (retryAfterSeconds <= 0) return undefined;
    const timer = setInterval(() => setRetryAfterSeconds((value) => Math.max(0, value - 1)), 1000);
    return () => clearInterval(timer);
  }, [retryAfterSeconds > 0]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Gửi một yêu cầu đã dựng sẵn (dùng cho cả gửi mới và "Thử lại"). */
  const runRequest = useCallback(
    async (request: AdvisorChatRequest) => {
      if (inFlightChatRef.current) return;
      inFlightChatRef.current = true;
      setError(null);
      setFailedRequest(null);
      setQuickReplies([]);
      setIsLoading(true);
      try {
        const response = await advisorApi.chat(request);
        setSessionId(response.sessionId);
        setSlots(response.slots);
        setLastCardIds(extractLastCardIds(response.cards));
        setQuickReplies(response.quick_replies);
        setMessages((prev) => [...prev, toAssistantMessage(response, createAdvisorMessageId('bot'))]);
      } catch (err) {
        if (isRateLimitError(err)) {
          setRetryAfterSeconds(getRetryAfterSeconds(err));
        } else {
          setError(toFriendlyAdvisorError(err));
        }
        setFailedRequest(request);
      } finally {
        inFlightChatRef.current = false;
        setIsLoading(false);
      }
    },
    []
  );

  const sendMessage = useCallback(
    async (text: string) => {
      if (inFlightChatRef.current || isLoading || retryAfterSeconds > 0 || !isAdvisorMessageValid(text)) return;
      const request = buildChatRequest({ message: text, messages, slots, lastCardIds, sessionId });
      setInput('');
      setMessages((prev) => [...prev, { id: createAdvisorMessageId('user'), role: 'user', content: request.message }]);
      await runRequest(request);
    },
    [isLoading, retryAfterSeconds, messages, slots, lastCardIds, sessionId, runRequest]
  );

  if (!shouldShowAdvisorWidget(pathname)) return null;

  return (
    <AiChatWidgetView
      isOpen={isOpen}
      isLoading={isLoading}
      messages={messages}
      quickReplies={quickReplies}
      input={input}
      error={error}
      requestDraft={buildDraftFromSlots(slots)}
      retryAfterSeconds={retryAfterSeconds}
      canRetry={failedRequest !== null}
      onRetry={() => failedRequest && void runRequest(failedRequest)}
      onToggle={() => setIsOpen((open) => !open)}
      onInputChange={setInput}
      onSend={() => void sendMessage(input)}
      onQuickReply={(reply) => void sendMessage(reply.message)}
    />
  );
}
