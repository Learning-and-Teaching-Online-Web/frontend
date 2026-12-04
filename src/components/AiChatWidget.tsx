import { useCallback, useEffect, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { Bot, Loader2, Send, X } from 'lucide-react';
import advisorApi from '../services/advisorApi';
import type { AdvisorChatMessage, AdvisorQuickReply, AdvisorSlots } from '../types/advisor.types';
import {
  ADVISOR_MESSAGE_MAX_LENGTH,
  ADVISOR_STARTER_REPLIES,
  ADVISOR_WELCOME_MESSAGE,
  DEFAULT_ADVISOR_SLOTS,
  createAdvisorMessageId,
  isAdvisorMessageValid,
  loadAdvisorSession,
  saveAdvisorSession,
  shouldSubmitOnKey,
  toFriendlyAdvisorError,
  trimHistory
} from './advisorChat.helpers';
import AdvisorCards from './advisor/AdvisorCards';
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

  const canSend = !isLoading && isAdvisorMessageValid(input);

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
                className={`ai-chat-message ai-chat-message-${message.role}${message.isError ? ' ai-chat-message-error' : ''}`}
              >
                {message.role === 'assistant' && !message.isError ? <ChatMarkdown content={message.content} /> : message.content}
                {message.cards && message.cards.length > 0 && <AdvisorCards cards={message.cards} />}
              </div>
            ))}
            {isLoading && (
              <div className="ai-chat-message ai-chat-message-assistant ai-chat-loading" role="status">
                <Loader2 size={16} className="ai-chat-spinner" aria-hidden="true" />
                <span>Đang soạn câu trả lời...</span>
              </div>
            )}
          </div>

          {error && (
            <div className="ai-chat-error" role="alert">
              {error}
            </div>
          )}

          {quickReplies.length > 0 && (
            <div className="ai-chat-quick-replies">
              {quickReplies.map((reply) => (
                <button
                  key={`${reply.label}-${reply.message}`}
                  type="button"
                  className="ai-chat-quick-reply"
                  disabled={isLoading}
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
  const [stored] = useState(() => loadAdvisorSession());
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
      ? (stored.messages[stored.messages.length - 1].quickReplies ?? [])
      : ADVISOR_STARTER_REPLIES
  );

  useEffect(() => {
    saveAdvisorSession({ sessionId, slots, messages, lastCardIds });
  }, [sessionId, slots, messages, lastCardIds]);

  const sendMessage = useCallback(
    async (text: string) => {
      if (isLoading || !isAdvisorMessageValid(text)) return;
      const content = text.trim();
      const history = trimHistory(messages);

      setError(null);
      setInput('');
      setQuickReplies([]);
      setMessages((prev) => [...prev, { id: createAdvisorMessageId('user'), role: 'user', content }]);
      setIsLoading(true);

      try {
        const response = await advisorApi.chat({
          message: content,
          history,
          slots,
          lastCardIds: lastCardIds.slice(0, 5),
          sessionId
        });
        setSessionId(response.sessionId);
        setSlots(response.slots);
        setLastCardIds(response.cards.flatMap((card) => (card.kind === 'course' ? [card.course_id] : [])).slice(0, 5));
        setQuickReplies(response.quick_replies);
        setMessages((prev) => [
          ...prev,
          {
            id: createAdvisorMessageId('bot'),
            role: 'assistant',
            content: response.reply,
            cards: response.cards,
            quickReplies: response.quick_replies
          }
        ]);
      } catch (err) {
        setError(toFriendlyAdvisorError(err));
      } finally {
        setIsLoading(false);
      }
    },
    [isLoading, messages, slots, lastCardIds, sessionId]
  );

  return (
    <AiChatWidgetView
      isOpen={isOpen}
      isLoading={isLoading}
      messages={messages}
      quickReplies={quickReplies}
      input={input}
      error={error}
      onToggle={() => setIsOpen((open) => !open)}
      onInputChange={setInput}
      onSend={() => void sendMessage(input)}
      onQuickReply={(reply) => void sendMessage(reply.message)}
    />
  );
}
