import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import EventCard from './EventCard';

describe('EventCard (TDD)', () => {
  const futureIso = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString();
  const pastIso = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();

  it('enables Book Tickets when upcoming and seats are available', () => {
    render(
      <EventCard
        event={{
          id: 'e1',
          eventCode: 'UP-01',
          name: 'Future Concert',
          venue: 'Main Arena',
          category: 'Concert',
          dateTime: futureIso,
          ticketPrice: 500,
          seatsAvailable: 25,
        }}
        onBookClick={vi.fn()}
      />
    );

    expect(screen.getByText('25 seats left')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /book tickets/i })).toBeEnabled();
  });

  it('disables booking button and shows Sold Out when seatsAvailable is 0', () => {
    render(
      <EventCard
        event={{
          id: 'e2',
          eventCode: 'SOLD-01',
          name: 'Full Show',
          venue: 'Club A',
          category: 'Theatre',
          dateTime: futureIso,
          ticketPrice: 300,
          seatsAvailable: 0,
        }}
        onBookClick={vi.fn()}
      />
    );

    expect(screen.getAllByText('Sold Out').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole('button', { name: /sold out/i })).toBeDisabled();
  });

  it('disables booking button and shows Event Started when event dateTime has already passed', () => {
    render(
      <EventCard
        event={{
          id: 'e3',
          eventCode: 'PAST-01',
          name: 'Started Gala',
          venue: 'Heritage Hall',
          category: 'Concert',
          dateTime: pastIso,
          ticketPrice: 600,
          seatsAvailable: 50,
        }}
        onBookClick={vi.fn()}
      />
    );

    expect(screen.getByText('Event Started')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /started/i })).toBeDisabled();
  });
});
