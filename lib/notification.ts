export function notify(
  title: string,
  body: string,
  tag: string,
  { onClick, silent = false }: { onClick?: () => void; silent?: boolean } = {},
) {
  if (!("Notification" in window) || Notification.permission !== "granted") return false;
  try {
    const notification = new Notification(title, { body, tag, silent });
    notification.onclick = () => {
      window.focus();
      onClick?.();
      notification.close();
    };
    return true;
  } catch {
    // not supported on Android Chrome
    return false;
  }
}
