import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../context/AuthContext';
import AdminDashboardPage from './AdminDashboardPage';

const futureIso = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString();

describe('AdminDashboardPage (TDD)', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('ebs_token', 'admin-jwt');
    localStorage.setItem(
      'ebs_user',
      JSON.stringify({ id: 'a1', name: 'Admin', email: 'admin@example.com', role: 'admin' })
    );
    vi.restoreAllMocks();
  });

  it('lists events and lets admin add seats', async () => {
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            success: true,
            data: {
              events: [
                {
                  id: 'e1',
                  eventCode: 'ADM-01',
                  name: 'Tech Expo',
                  venue: 'Hall A',
                  category: 'Conference',
                  dateTime: futureIso,
                  ticketPrice: 1000,
                  seatsAvailable: 25,
                },
              ],
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            success: true,
            data: {
              event: {
                id: 'e1',
                eventCode: 'ADM-01',
                name: 'Tech Expo',
                venue: 'Hall A',
                category: 'Conference',
                dateTime: futureIso,
                ticketPrice: 1000,
                seatsAvailable: 75,
              },
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      );

    render(
      <MemoryRouter>
        <AuthProvider>
          <AdminDashboardPage />
        </AuthProvider>
      </MemoryRouter>
    );

    expect(await screen.findByText('Tech Expo')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /\+ add seats/i }));

    const dialog = screen.getByRole('dialog');
    const seatsInput = within(dialog).getByLabelText(/seats to add/i);
    fireEvent.change(seatsInput, { target: { value: '50' } });
    fireEvent.click(within(dialog).getByRole('button', { name: /^add seats$/i }));

    await waitFor(() => {
      expect(screen.getByText('75')).toBeInTheDocument();
    });
  });

  it('lets admin create a new event and delete an unbooked event with confirmation', async () => {
    const newEvent = {
      id: 'e2',
      eventCode: 'NEW-01',
      name: 'Cloud Day',
      venue: 'Expo Center',
      category: 'Conference',
      dateTime: futureIso,
      ticketPrice: 450,
      seatsAvailable: 100,
    };

    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ success: true, data: { events: [] } }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ success: true, data: { event: newEvent } }), {
          status: 201,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ success: true, data: { events: [newEvent] } }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ success: true, data: { message: 'Event deleted successfully' } }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      );

    render(
      <MemoryRouter>
        <AuthProvider>
          <AdminDashboardPage />
        </AuthProvider>
      </MemoryRouter>
    );

    expect(await screen.findByText(/no upcoming events/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /\+ create event/i }));

    const createDialog = screen.getByRole('dialog');
    fireEvent.change(within(createDialog).getByLabelText(/event code/i), {
      target: { value: 'NEW-01' },
    });
    fireEvent.change(within(createDialog).getByLabelText(/event name/i), {
      target: { value: 'Cloud Day' },
    });
    fireEvent.change(within(createDialog).getByLabelText(/venue/i), {
      target: { value: 'Expo Center' },
    });
    fireEvent.change(within(createDialog).getByLabelText(/date & time/i), {
      target: { value: '2027-06-15T18:00' },
    });
    fireEvent.click(within(createDialog).getByRole('button', { name: /create event/i }));

    expect(await screen.findByText('Cloud Day')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^delete$/i }));
    const confirmDialog = await screen.findByRole('dialog');
    fireEvent.click(within(confirmDialog).getByRole('button', { name: /delete event/i }));

    await waitFor(() => {
      expect(screen.queryByText('Cloud Day')).not.toBeInTheDocument();
    });
  });

  it('lets admin edit an existing event', async () => {
    const existingEvent = {
      id: 'e1',
      eventCode: 'ED-01',
      name: 'Original Name',
      venue: 'Hall 1',
      category: 'Concert',
      dateTime: futureIso,
      ticketPrice: 200,
      seatsAvailable: 40,
    };
    const updatedEvent = { ...existingEvent, name: 'Updated Name' };

    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ success: true, data: { events: [existingEvent] } }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ success: true, data: { event: updatedEvent } }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ success: true, data: { events: [updatedEvent] } }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      );

    render(
      <MemoryRouter>
        <AuthProvider>
          <AdminDashboardPage />
        </AuthProvider>
      </MemoryRouter>
    );

    expect(await screen.findByText('Original Name')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^edit$/i }));

    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText(/event name/i), {
      target: { value: 'Updated Name' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: /update event/i }));

    expect(await screen.findByText('Updated Name')).toBeInTheDocument();
  });
});
