# Boardgame Hub

Bộ sưu tập board game multiplayer chạy trên trình duyệt, không cần đăng nhập.

## Danh sách game

| Game | Thư mục | Cổng mặc định |
| --- | --- | --- |
| Monopoly Deal | `monopoly-deal/` | `http://localhost:3001` |
| Ai Là Gián Điệp (Who Is Spy) | `who-is-spy/` | `http://localhost:3002` |

## Chạy nhanh

```bash
./start.sh    # Khởi động cả 2 server (tự cài node_modules & build nếu thiếu)
./status.sh   # Kiểm tra trạng thái & HTTP health
./stop.sh     # Dừng cả 2 server
```

Có thể build lại frontend của `who-is-spy` khi khởi động:

```bash
BUILD=1 ./start.sh
```

## Auto-start (systemd user services)

```bash
./install-autostart.sh
```

Script sẽ tạo và kích hoạt 2 service:
- `boardgame-monopoly-deal.service` (port `3001`, `Restart=always`)
- `boardgame-who-is-spy.service` (port `3002`, `Restart=always`)

Để server tự chạy ngay khi máy reboot mà không cần đăng nhập trước:

```bash
sudo loginctl enable-linger "$USER"
```

Xem log realtime:

```bash
journalctl --user -u boardgame-monopoly-deal.service -f
journalctl --user -u boardgame-who-is-spy.service -f
```
