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

## Chạy sau domain / reverse proxy

- Link mời phòng được tạo từ địa chỉ trang đang mở (domain hoặc IP mà người chơi đang dùng) + `/?room=MÃ`, ví dụ `https://game.example.com/?room=AB12`. Không cần cấu hình IP.
- Nút "Sao chép link" chạy được cả khi trang dùng `http://` (không HTTPS): trình duyệt chặn Clipboard API thì app dùng cách sao chép cũ, nếu vẫn bị chặn thì hiện hộp thoại chứa link để tự sao chép.
- `who-is-spy` build với đường dẫn tương đối nên có thể đặt dưới subpath, ví dụ nginx `location /spy/ { proxy_pass http://127.0.0.1:3002/; proxy_http_version 1.1; proxy_set_header Upgrade $http_upgrade; proxy_set_header Connection "upgrade"; }`. Socket.io tự dùng `/spy/socket.io`.

Sau khi pull code mới của `who-is-spy`, nhớ build lại frontend: `BUILD=1 ./start.sh` (hoặc `cd who-is-spy && npm run build`).

## Chạy 2 game trên 1 port (sub route)

```bash
./start-gateway.sh        # http://<host>:8555/spy/ và http://<host>:8555/monopoly/
./start-gateway.sh stop
```

`gateway.js` (Node thuần, không cần cài thêm) nghe ở `GATEWAY_PORT` (mặc định 8555), bỏ prefix rồi chuyển tiếp `/spy/` tới who-is-spy (`SPY_PORT`, mặc định 3012) và `/monopoly/` tới monopoly-deal (`MONOPOLY_PORT`, mặc định 3011), kể cả WebSocket. Trang `/` liệt kê 2 game. Log ở `logs/gw-*.log`.
