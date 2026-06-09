import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/axios';
import { toast } from 'react-hot-toast';

const TIME_SLOTS = [
  '09:00 AM',
  '10:00 AM',
  '11:00 AM',
  '12:00 PM',
  '02:00 PM',
  '03:00 PM',
  '04:00 PM',
  '05:00 PM',
];

export function CustomerBookings() {
  const queryClient = useQueryClient();

  // Booking states
  const [selectedConsultantId, setSelectedConsultantId] = useState('');
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedTimeSlot, setSelectedTimeSlot] = useState('');
  const [notes, setNotes] = useState('');

  // Fetch current client bookings
  const { data: bookings, isLoading: bookingsLoading } = useQuery<any[]>({
    queryKey: ['customerBookings'],
    queryFn: async () => {
      const response: any = await api.get('/bookings');
      return response.data || response;
    }
  });

  // Fetch consultants list
  const { data: consultants, isLoading: consultantsLoading } = useQuery<any[]>({
    queryKey: ['activeConsultants'],
    queryFn: async () => {
      const response: any = await api.get('/bookings/consultants');
      return response.data || response;
    }
  });

  // Create Booking mutation
  const createBookingMutation = useMutation({
    mutationFn: async () => {
      if (!selectedConsultantId || !selectedDate || !selectedTimeSlot) {
        throw new Error('Please fill in all scheduling fields');
      }

      // Convert slot & date to ISO DateTime
      const [time, modifier] = selectedTimeSlot.split(' ');
      let [hours, minutes] = time.split(':').map(Number);
      if (modifier === 'PM' && hours < 12) hours += 12;
      if (modifier === 'AM' && hours === 12) hours = 0;

      const dateObj = new Date(selectedDate);
      dateObj.setHours(hours, minutes, 0, 0);

      const response = await api.post('/bookings', {
        consultantId: selectedConsultantId,
        dateTime: dateObj.toISOString(),
        durationMinutes: 30,
        notes,
      });

      return response.data || response;
    },
    onSuccess: () => {
      toast.success('Consultation booked successfully!');
      setSelectedConsultantId('');
      setSelectedDate('');
      setSelectedTimeSlot('');
      setNotes('');
      queryClient.invalidateQueries({ queryKey: ['customerBookings'] });
    },
    onError: (err: any) => {
      toast.error(err.message || 'Failed to book consultation');
    },
  });

  // Cancel Booking mutation
  const cancelBookingMutation = useMutation({
    mutationFn: async (bookingId: string) => {
      const response = await api.patch(`/bookings/${bookingId}/status`, {
        status: 'CANCELLED',
      });
      return response.data || response;
    },
    onSuccess: () => {
      toast.success('Consultation cancelled successfully!');
      queryClient.invalidateQueries({ queryKey: ['customerBookings'] });
    },
    onError: (err: any) => {
      toast.error(err.message || 'Failed to cancel booking');
    },
  });

  const getStatusBadge = (status: string) => {
    let color = 'var(--text-tertiary)';
    if (status === 'CONFIRMED') color = 'var(--color-success)';
    if (status === 'CANCELLED') color = 'var(--color-error)';
    if (status === 'COMPLETED') color = 'var(--color-primary)';

    return (
      <span style={{
        fontSize: '11px',
        fontWeight: 700,
        textTransform: 'uppercase',
        padding: '2px 8px',
        borderRadius: '12px',
        backgroundColor: `${color}15`,
        color,
      }}>
        {status}
      </span>
    );
  };



  return (
    <div className="animate-slide-up" style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <header>
        <h1 style={{ fontFamily: 'var(--font-display)', margin: 0 }}>Consultation Bookings</h1>
        <p style={{ color: 'var(--text-secondary)', margin: '4px 0 0' }}>Schedule and manage meetings with your dedicated visa consultants.</p>
      </header>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '24px' }}>
        {/* Left: Scheduling Calendly-style Form */}
        <div className="pipeline-card" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <h3 style={{ margin: 0, fontFamily: 'var(--font-display)' }}>Book a New Session</h3>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              createBookingMutation.mutate();
            }}
            style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}
          >
            {/* Consultant Selection */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>Select Consultant</label>
              <select
                required
                value={selectedConsultantId}
                onChange={(e) => setSelectedConsultantId(e.target.value)}
                style={{
                  padding: '10px',
                  borderRadius: 'var(--border-radius-sm)',
                  border: '1px solid var(--border-color)',
                  backgroundColor: 'var(--bg-tertiary)',
                  color: 'var(--text-primary)',
                  outline: 'none',
                }}
              >
                <option value="">-- Choose Advisor --</option>
                {consultantsLoading ? (
                  <option disabled>Loading advisors...</option>
                ) : (
                  consultants?.map((c: any) => (
                    <option key={c._id} value={c._id}>
                      {c.firstName} {c.lastName} ({c.role})
                    </option>
                  ))
                )}
              </select>
            </div>

            {/* Date Selection */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>Select Date</label>
              <input
                required
                type="date"
                value={selectedDate}
                min={new Date().toISOString().split('T')[0]}
                onChange={(e) => setSelectedDate(e.target.value)}
                style={{
                  padding: '10px',
                  borderRadius: 'var(--border-radius-sm)',
                  border: '1px solid var(--border-color)',
                  backgroundColor: 'var(--bg-tertiary)',
                  color: 'var(--text-primary)',
                  outline: 'none',
                }}
              />
            </div>

            {/* Time Slot Selector */}
            {selectedDate && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>Available Time Slots</label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px' }}>
                  {TIME_SLOTS.map((slot) => {
                    const isSelected = selectedTimeSlot === slot;
                    return (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => setSelectedTimeSlot(slot)}
                        style={{
                          padding: '8px',
                          fontSize: '11px',
                          fontWeight: 600,
                          borderRadius: 'var(--border-radius-sm)',
                          border: isSelected ? '1px solid var(--color-primary)' : '1px solid var(--border-color)',
                          backgroundColor: isSelected ? 'var(--bg-accent-trans)' : 'var(--bg-tertiary)',
                          color: isSelected ? 'var(--color-primary)' : 'var(--text-primary)',
                          cursor: 'pointer',
                          textAlign: 'center',
                          transition: 'all var(--transition-fast)'
                        }}
                      >
                        {slot}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Notes */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>Meeting Purpose / Notes</label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Discuss visa documentation review"
                rows={3}
                style={{
                  padding: '10px',
                  borderRadius: 'var(--border-radius-sm)',
                  border: '1px solid var(--border-color)',
                  backgroundColor: 'var(--bg-tertiary)',
                  color: 'var(--text-primary)',
                  outline: 'none',
                  resize: 'none'
                }}
              />
            </div>

            <button
              type="submit"
              disabled={createBookingMutation.isPending || !selectedConsultantId || !selectedDate || !selectedTimeSlot}
              className="primary-button"
              style={{
                width: '100%',
                padding: '12px',
                fontWeight: 600,
                cursor: (createBookingMutation.isPending || !selectedConsultantId || !selectedDate || !selectedTimeSlot) ? 'not-allowed' : 'pointer'
              }}
            >
              {createBookingMutation.isPending ? 'Scheduling Session...' : 'Confirm Session 📅'}
            </button>
          </form>
        </div>

        {/* Right: Booking History & Active Meetings */}
        <div className="pipeline-card" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <h3 style={{ margin: 0, fontFamily: 'var(--font-display)' }}>Scheduled Appointments</h3>

          {bookingsLoading ? (
            <div className="empty-state">Loading appointments...</div>
          ) : !bookings || bookings.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '30px 0', color: 'var(--text-tertiary)' }}>
              <span style={{ fontSize: '36px', display: 'block', marginBottom: '8px' }}>🗓️</span>
              No appointments scheduled yet.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', maxHeight: '500px', overflowY: 'auto' }}>
              {bookings.map((booking: any) => {
                const dateVal = new Date(booking.dateTime);
                const isConfirmed = booking.status === 'CONFIRMED';
                return (
                  <div
                    key={booking._id}
                    style={{
                      padding: '16px',
                      borderRadius: 'var(--border-radius-sm)',
                      backgroundColor: 'var(--bg-tertiary)',
                      border: '1px solid var(--border-color)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '12px'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '14px', fontWeight: 700 }}>
                        {dateVal.toLocaleDateString()} at {dateVal.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                      {getStatusBadge(booking.status)}
                    </div>

                    <div style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                      <p style={{ margin: '0 0 4px' }}><strong>Advisor:</strong> {booking.consultantName}</p>
                      {booking.notes && <p style={{ margin: '0 0 4px' }}><strong>Purpose:</strong> {booking.notes}</p>}
                    </div>

                    {isConfirmed && booking.meetLink && (
                      <div style={{ display: 'flex', gap: '10px', marginTop: '4px' }}>
                        <a
                          href={booking.meetLink}
                          target="_blank"
                          rel="noreferrer"
                          className="primary-button"
                          style={{
                            flex: 1,
                            padding: '8px 12px',
                            fontSize: '12px',
                            textAlign: 'center',
                            textDecoration: 'none',
                            fontWeight: 600
                          }}
                        >
                          🎥 Join Google Meet
                        </a>
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm('Are you sure you want to cancel this booking?')) {
                              cancelBookingMutation.mutate(booking._id);
                            }
                          }}
                          className="secondary-button"
                          style={{
                            padding: '8px 12px',
                            fontSize: '12px',
                            color: 'var(--color-error)',
                            borderColor: 'var(--color-error)',
                            fontWeight: 600
                          }}
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
