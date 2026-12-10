const NOTICE_ICONS = {
  error: "⛔",
  warning: "⚠️",
  info: "ℹ️",
};

export default function NoticeBanner({ notice, onClose }) {
  if (!notice) {
    return null;
  }

  const icon = NOTICE_ICONS[notice.type] || NOTICE_ICONS.info;

  return (
    <div className={`notice notice-${notice.type}`} role="alert">
      <div className="notice-body">
        <span className="notice-icon" aria-hidden="true">
          {icon}
        </span>
        <div>
          <strong>{notice.title}: </strong>
          <span>{notice.message}</span>
        </div>
      </div>
      <button
        type="button"
        className="btn"
        onClick={onClose}
      >
        Закрыть
      </button>
    </div>
  );
}
