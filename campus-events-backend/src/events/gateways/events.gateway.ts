
import {
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type { Server } from 'socket.io';
import type { Event } from '../interfaces/event.interface.js';

interface PublicEventNotification {
  id: string;
  title: string;
  location: string;
  eventDate: string;
  category: string;
}

const allowedOrigins = (process.env.CORS_ORIGIN ?? '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

@WebSocketGateway({
  namespace: '/events',
  cors: {
    origin: allowedOrigins,
    credentials: true,
  },
})
export class EventsGateway {
  @WebSocketServer()
  server!: Server;

  // Publish only safe information about publicly visible events.
  broadcastEventState(event: Event): void {
    if (!event.isPublished) {
      this.broadcastEventRemoved(event.id);
      return;
    }

    const notification: PublicEventNotification = {
      id: event.id,
      title: event.title,
      location: event.location,
      eventDate: event.eventDate,
      category: event.category,
    };

    this.server?.emit('event:updated', notification);
  }

  // Remove an event from public listings.
  broadcastEventRemoved(eventId: string): void {
    this.server?.emit('event:removed', { id: eventId });
  }
}
