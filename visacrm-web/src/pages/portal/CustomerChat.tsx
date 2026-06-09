import { useState, useRef, useEffect } from 'react';
import { useAuth } from '../../features/auth/hooks/useAuth';

interface Message {
  id: string;
  sender: 'client' | 'advisor';
  senderName: string;
  text: string;
  timestamp: Date;
}

export function CustomerChat() {
  const { user } = useAuth();
  const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      sender: 'advisor',
      senderName: 'Apex Advisor',
      text: 'Hello! Welcome to your support chat. How can we help you with your visa application today?',
      timestamp: new Date(Date.now() - 3600000 * 2), // 2 hours ago
    },
    {
      id: '2',
      sender: 'client',
      senderName: user ? `${user.firstName} ${user.lastName}` : 'Client',
      text: 'Hi, I just uploaded my travel itinerary. Can you please check if it is correct?',
      timestamp: new Date(Date.now() - 3600000 * 1), // 1 hour ago
    },
    {
      id: '3',
      sender: 'advisor',
      senderName: 'Apex Advisor',
      text: 'Yes, I see the file. It looks perfect! I have updated your checklist status to approved. Let us know if you have any other questions.',
      timestamp: new Date(Date.now() - 1800000), // 30 mins ago
    },
  ]);
  const [inputValue, setInputValue] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputValue.trim()) return;

    const newMsg: Message = {
      id: Date.now().toString(),
      sender: 'client',
      senderName: user ? `${user.firstName} ${user.lastName}` : 'Client',
      text: inputValue.trim(),
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, newMsg]);
    setInputValue('');

    // Simulate auto-reply from advisor after 1.5 seconds
    setTimeout(() => {
      const autoReply: Message = {
        id: (Date.now() + 1).toString(),
        sender: 'advisor',
        senderName: 'Apex Advisor',
        text: 'Thank you for your message! Our team will review this shortly and get back to you.',
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, autoReply]);
    }, 1500);
  };

  return (
    <div className="animate-slide-up" style={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 150px)', gap: '16px' }}>
      <header>
        <h1 style={{ fontFamily: 'var(--font-display)', margin: 0 }}>Chat Support</h1>
        <p style={{ color: 'var(--text-secondary)', margin: '4px 0 0' }}>Chat directly with your assigned visa consultant.</p>
      </header>

      <div className="pipeline-card" style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', padding: 0 }}>
        {/* Messages List Area */}
        <div style={{ flex: 1, padding: '20px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '16px', backgroundColor: 'var(--bg-tertiary)' }}>
          {messages.map((msg) => {
            const isClient = msg.sender === 'client';
            return (
              <div
                key={msg.id}
                style={{
                  alignSelf: isClient ? 'flex-end' : 'flex-start',
                  maxWidth: '70%',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '4px',
                  alignItems: isClient ? 'flex-end' : 'flex-start'
                }}
              >
                <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-secondary)' }}>
                  {msg.senderName}
                </span>
                
                <div style={{
                  padding: '12px 16px',
                  borderRadius: isClient ? '16px 16px 4px 16px' : '16px 16px 16px 4px',
                  backgroundColor: isClient ? 'var(--color-primary)' : 'var(--bg-secondary)',
                  color: isClient ? 'var(--text-light)' : 'var(--text-primary)',
                  fontSize: '14px',
                  boxShadow: 'var(--shadow-xs)'
                }}>
                  {msg.text}
                </div>

                <span style={{ fontSize: '10px', color: 'var(--text-tertiary)' }}>
                  {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
            );
          })}
          <div ref={messagesEndRef} />
        </div>

        {/* Message Composer Area */}
        <form onSubmit={handleSendMessage} style={{ display: 'flex', padding: '16px', borderTop: '1px solid var(--border-color)', gap: '12px', backgroundColor: 'var(--bg-secondary)' }}>
          <input
            type="text"
            placeholder="Type your message here..."
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            style={{
              flex: 1,
              padding: '12px 16px',
              borderRadius: '24px',
              border: '1px solid var(--border-color)',
              backgroundColor: 'var(--bg-tertiary)',
              color: 'var(--text-primary)',
              outline: 'none',
              fontSize: '14px'
            }}
          />
          <button
            type="submit"
            className="primary-button"
            style={{
              padding: '10px 24px',
              borderRadius: '24px',
              fontWeight: 600,
              cursor: 'pointer'
            }}
          >
            Send
          </button>
        </form>
      </div>
    </div>
  );
}
