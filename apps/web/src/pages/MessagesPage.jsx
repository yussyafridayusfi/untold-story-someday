import { useState } from 'react';
import { useOutletContext } from 'react-router';
import { RoomHeader } from '../components/RoomHeader.jsx';
import { SupportSheet } from '../components/SupportSheet.jsx';
import { pickMessage } from '../features/messages/messages.js';

export function MessagesPage() {
  const { settings } = useOutletContext();
  const [message, setMessage] = useState(() => pickMessage(null));
  const [supportOpen, setSupportOpen] = useState(false);

  return (
    <section className="page page--messages">
      <RoomHeader place="post" />
      <header className="page__header">
        <p className="page__eyebrow">The post office</p>
        <h1 className="page__title">Messages you may read</h1>
        <p className="page__intro">
          Short notes, picked at random. Read one, or ask for another. Nothing here is sent to anyone or saved.
        </p>
      </header>

      <div className="calls-support">
        <p>Need a real person right now?</p>
        <button type="button" className="btn btn--secondary btn--small" onClick={() => setSupportOpen(true)}>
          Find support
        </button>
      </div>

      <figure className="message-card">
        <p className="message-card__text" aria-live="polite">
          {message.text}
        </p>
        <button type="button" className="btn btn--primary btn--small" onClick={() => setMessage(pickMessage(message.key))}>
          Another message
        </button>
      </figure>

      <SupportSheet open={supportOpen} onClose={() => setSupportOpen(false)} supportContact={settings?.supportContact} />
    </section>
  );
}
