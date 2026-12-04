import ReactMarkdown from 'react-markdown';

interface ChatMarkdownProps {
  content: string;
}

/**
 * Hiển thị Markdown của bot. Không bật HTML thô (không dùng rehype-raw): thẻ như <script> chỉ hiện thành chữ.
 * Ảnh bị chặn (tránh theo dõi), liên kết mở tab mới.
 */
export default function ChatMarkdown({ content }: ChatMarkdownProps) {
  return (
    <div className="ai-chat-markdown">
      <ReactMarkdown
        disallowedElements={['img']}
        unwrapDisallowed
        components={{
          a: ({ href, children }) => (
            <a href={href} target="_blank" rel="noopener noreferrer">
              {children}
            </a>
          )
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
