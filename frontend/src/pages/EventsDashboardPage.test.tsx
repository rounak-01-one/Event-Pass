import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../context/AuthContext';
import EventsDashboardPage from './EventsDashboardPage';

const futureIso = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

function seedLoggedInUser() {
  localStorage.setItem('ebs_token', 'valid-jwt');
  localStorage.setItem(
    'ebs_user',
    JSON.stringify({ id: 'u1', name: 'Alice', email: 'alice@example.com', role: 'user' })
  );
}

describe('EventsDashboardPage & BookingModal (TDD)', () => {
  beforeEach(() => {
    localStorage.clear();
    seedLoggedInUser();
    vi.restoreAllMocks();
  });

  it('renders upcoming events, disables sold-out events, and books tickets with live total & seat refresh', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            success: true,
            data: {
              events: [
                {
                  id: 'e1',
                  eventCode: 'CON-01',
                  name: 'Indie Rock Live',
                  venue: 'Mumbai Dome',
                  category: 'Concert',
                  dateTime: futureIso,
                  ticketPrice: 500,
                  seatsAvailable: 10,
                },
                {
                  id: 'e2',
                  eventCode: 'SOLD-01',
                  name: 'Sold Out Show',
                  venue: 'Club B',
                  category: 'Theatre',
                  dateTime: futureIso,
                  ticketPrice: 300,
                  seatsAvailable: 0,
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
              booking: {
                id: 'b1',
                userId: 'u1',
                eventId: 'e1',
                tickets: 3,
                totalPrice: 1500,
                bookedAt: new Date().toISOString(),
                status: 'confirmed',
              },
              seatsAvailable: 7,
            },
          }),
          { status: 201, headers: { 'Content-Type': 'application/json' } }
        )
      );

    render(
      <MemoryRouter>
        <AuthProvider>
          <EventsDashboardPage />
        </AuthProvider>
      </MemoryRouter>
    );

    expect(await screen.findByText('Indie Rock Live')).toBeInTheDocument();
    expect(screen.getByText('Sold Out Show')).toBeInTheDocument();

    const bookButtons = screen.getAllByRole('button', { name: /book tickets|sold out/i });
    expect(bookButtons[0]).toBeEnabled();
    expect(bookButtons[1]).toBeDisabled();

    fireEvent.click(bookButtons[0]);

    const qtyInput = await screen.findByLabelText(/number of tickets/i);
    fireEvent.change(qtyInput, { target: { value: '3' } });

    expect(screen.getByText(/1,500|1500/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /confirm booking/i }));

    await waitFor(() => {
      expect(screen.getByText(/booking confirmed/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/7 seats left/i)).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('calls backend search endpoint with filters and displays empty state when none match', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ success: true, data: { events: [] } }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ success: true, data: { events: [] } }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      );

    render(
      <MemoryRouter>
        <AuthProvider>
          <EventsDashboardPage />
        </AuthProvider>
      </MemoryRouter>
    );

    expect(await screen.findByText(/no upcoming events/i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/event name/i), { target: { value: 'Jazz' } });
    fireEvent.click(screen.getByRole('button', { name: /search/i }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenLastCalledWith(
        expect.stringContaining('/events/search?name=Jazz'),
        expect.any(Object)
      );
    });
  });

  it('shows client validation error on invalid price range in SearchFilterBar', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ success: true, data: { events: [] } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );

    render(
      <MemoryRouter>
        <AuthProvider>
          <EventsDashboardPage />
        </AuthProvider>
      </MemoryRouter>
    );

    await screen.findByText(/no upcoming events/i);

    fireEvent.change(screen.getByLabelText(/min price/i), { target: { value: '1000' } });
    fireEvent.change(screen.getByLabelText(/max price/i), { target: { value: '500' } });
    fireEvent.click(screen.getByRole('button', { name: /search/i }));

    expect(
      await screen.findByText(/minimum price must be less than or equal to maximum price/i)
    ).toBeInTheDocument();
  });
});
