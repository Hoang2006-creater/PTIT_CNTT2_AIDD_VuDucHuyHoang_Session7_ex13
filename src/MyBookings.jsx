import {useEffect, useState} from 'react';

const WEEKDAYS = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
const CURRENT_OWNER = 'Nam';
const COLLEAGUES = ['Hà', 'Linh', 'Minh'];

function formatDate(isoDate) {
  const [year, month, day] = isoDate.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  const weekday = WEEKDAYS[date.getDay()];
  const dd = String(day).padStart(2, '0');
  const mm = String(month).padStart(2, '0');
  return `${weekday}, ${dd}/${mm}`;
}

function hasBookingStarted(isoDate, startTime) {
  const [year, month, day] = isoDate.split('-').map(Number);
  const [hour, minute] = startTime.split(':').map(Number);
  return new Date(year, month - 1, day, hour, minute) <= new Date();
}

export default function MyBookings({onBookRoom}) {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [confirmingId, setConfirmingId] = useState(null);
  const [cancellingId, setCancellingId] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [savingId, setSavingId] = useState(null);
  const [editStartTime, setEditStartTime] = useState('');
  const [editEndTime, setEditEndTime] = useState('');
  const [editError, setEditError] = useState('');
  const [transferringId, setTransferringId] = useState(null);
  const [transferTarget, setTransferTarget] = useState(COLLEAGUES[0]);
  const [transferringBusyId, setTransferringBusyId] = useState(null);
  const [transferError, setTransferError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  useEffect(() => {
    let active = true;
    fetch('/api/bookings?owner=Nam')
      .then((response) => {
        if (!response.ok) throw new Error('Không tải được danh sách lịch');
        return response.json();
      })
      .then((data) => {
        if (active) {
          setBookings(data);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err.message);
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const cancelBooking = async (id) => {
    setCancellingId(id);
    setError('');
    try {
      const response = await fetch(`/api/bookings/${id}/cancel`, {method: 'PATCH'});
      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        throw new Error(result.error || 'Không thể hủy lịch');
      }
      setBookings((prev) => prev.filter((item) => item.id !== id));
      setConfirmingId(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setCancellingId(null);
    }
  };

  const startEditing = (booking) => {
    setConfirmingId(null);
    setTransferringId(null);
    setTransferError('');
    setEditingId(booking.id);
    setEditStartTime(booking.startTime);
    setEditEndTime(booking.endTime);
    setEditError('');
  };

  const startTransferring = (booking) => {
    setConfirmingId(null);
    setEditingId(null);
    setEditError('');
    setTransferringId(booking.id);
    setTransferTarget(COLLEAGUES[0]);
    setTransferError('');
  };

  const cancelTransferring = () => {
    setTransferringId(null);
    setTransferError('');
  };

  const confirmTransfer = async (event, id) => {
    event.preventDefault();
    setTransferringBusyId(id);
    setTransferError('');
    setSuccessMessage('');
    try {
      const response = await fetch(`/api/bookings/${id}/transfer`, {
        method: 'PATCH',
        headers: {'content-type': 'application/json'},
        body: JSON.stringify({currentOwner: CURRENT_OWNER, targetOwner: transferTarget}),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(result.error || 'Không thể chuyển lịch');
      }
      setBookings((prev) => prev.filter((item) => item.id !== id));
      setTransferringId(null);
      setSuccessMessage(`Đã chuyển lịch cho ${transferTarget}`);
    } catch (err) {
      setTransferError(err.message);
    } finally {
      setTransferringBusyId(null);
    }
  };

  const cancelEditing = () => {
    setEditingId(null);
    setEditError('');
  };

  const saveTimeChange = async (event, id) => {
    event.preventDefault();
    if (!editStartTime || !editEndTime) {
      setEditError('Vui lòng chọn đầy đủ giờ bắt đầu và giờ kết thúc.');
      return;
    }
    if (editEndTime <= editStartTime) {
      setEditError('Giờ kết thúc phải sau giờ bắt đầu.');
      return;
    }
    setSavingId(id);
    setEditError('');
    try {
      const response = await fetch(`/api/bookings/${id}/reschedule`, {
        method: 'PATCH',
        headers: {'content-type': 'application/json'},
        body: JSON.stringify({startTime: editStartTime, endTime: editEndTime}),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(result.error || 'Không thể đổi giờ');
      }
      setBookings((prev) =>
        prev
          .map((item) => (item.id === id ? result.booking : item))
          .sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime)),
      );
      setEditingId(null);
    } catch (err) {
      setEditError(err.message);
    } finally {
      setSavingId(null);
    }
  };

  if (loading) {
    return <p className="status-text">Đang tải lịch đặt phòng...</p>;
  }

  return (
    <section className="my-bookings">
      {successMessage && <p className="success-text">{successMessage}</p>}
      {error && <p className="error-text">{error}</p>}
      {bookings.length === 0 ? (
        <div className="empty-state">
          <p>Bạn chưa có lịch đặt phòng nào.</p>
          <button type="button" className="btn-primary" onClick={onBookRoom}>
            Đặt phòng
          </button>
        </div>
      ) : (
        <div className="booking-list">
          {bookings.map((booking) => {
            const isEditing = editingId === booking.id;
            const isConfirming = confirmingId === booking.id;
            const isTransferring = transferringId === booking.id;
            const isStarted = hasBookingStarted(booking.date, booking.startTime);

            return (
              <article key={booking.id} className="booking-card">
                <div className="booking-card-main">
                  <div className="booking-info">
                    <h2 className="booking-title">{booking.title}</h2>
                    <p className="booking-room">{booking.roomName}</p>
                    <p className="booking-time">
                      {formatDate(booking.date)} · {booking.startTime}–{booking.endTime}
                      {isStarted && <span className="booking-started-tag"> · Đã bắt đầu</span>}
                    </p>
                  </div>
                  <div className="booking-actions">
                    {isConfirming ? (
                      <>
                        <button
                          type="button"
                          className="btn-primary"
                          disabled={cancellingId === booking.id}
                          onClick={() => cancelBooking(booking.id)}
                        >
                          Chắc chắn hủy
                        </button>
                        <button
                          type="button"
                          className="btn-secondary"
                          disabled={cancellingId === booking.id}
                          onClick={() => setConfirmingId(null)}
                        >
                          Giữ lại
                        </button>
                      </>
                    ) : (
                      !isEditing &&
                      !isTransferring && (
                        <>
                          <button
                            type="button"
                            className="btn-secondary"
                            disabled={isStarted}
                            title={isStarted ? 'Không thể chuyển lịch đã bắt đầu' : undefined}
                            onClick={() => startTransferring(booking)}
                          >
                            Chuyển lịch
                          </button>
                          <button
                            type="button"
                            className="btn-secondary"
                            onClick={() => startEditing(booking)}
                          >
                            Đổi giờ
                          </button>
                          <button
                            type="button"
                            className="btn-secondary"
                            onClick={() => {
                              setEditingId(null);
                              setEditError('');
                              setTransferringId(null);
                              setTransferError('');
                              setConfirmingId(booking.id);
                            }}
                          >
                            Hủy lịch
                          </button>
                        </>
                      )
                    )}
                  </div>
                </div>
                {isTransferring && (
                  <form className="booking-transfer-form" onSubmit={(event) => confirmTransfer(event, booking.id)}>
                    <label>
                      Chuyển cho
                      <select
                        value={transferTarget}
                        onChange={(event) => {
                          setTransferTarget(event.target.value);
                          setTransferError('');
                        }}
                      >
                        {COLLEAGUES.map((colleague) => (
                          <option key={colleague} value={colleague}>
                            {colleague}
                          </option>
                        ))}
                      </select>
                    </label>
                    <p className="transfer-confirm-text">
                      Bạn có chắc muốn chuyển lịch này cho <strong>{transferTarget}</strong>?
                    </p>
                    {transferError && <p className="booking-edit-error">{transferError}</p>}
                    <div className="booking-edit-actions">
                      <button type="submit" className="btn-primary" disabled={transferringBusyId === booking.id}>
                        Chắc chắn chuyển
                      </button>
                      <button
                        type="button"
                        className="btn-secondary"
                        disabled={transferringBusyId === booking.id}
                        onClick={cancelTransferring}
                      >
                        Giữ lại
                      </button>
                    </div>
                  </form>
                )}
                {isEditing && (
                  <form className="booking-edit-form" onSubmit={(event) => saveTimeChange(event, booking.id)}>
                    <div className="booking-edit-fields">
                      <label>
                        Từ
                        <input
                          type="time"
                          value={editStartTime}
                          onChange={(event) => setEditStartTime(event.target.value)}
                        />
                      </label>
                      <label>
                        Đến
                        <input
                          type="time"
                          value={editEndTime}
                          onChange={(event) => setEditEndTime(event.target.value)}
                        />
                      </label>
                    </div>
                    {editError && <p className="booking-edit-error">{editError}</p>}
                    <div className="booking-edit-actions">
                      <button type="submit" className="btn-primary" disabled={savingId === booking.id}>
                        Lưu giờ
                      </button>
                      <button
                        type="button"
                        className="btn-secondary"
                        disabled={savingId === booking.id}
                        onClick={cancelEditing}
                      >
                        Đóng
                      </button>
                    </div>
                  </form>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
