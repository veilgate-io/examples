package example;

import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.Map;

import javax.imageio.ImageIO;

import jakarta.websocket.OnMessage;
import jakarta.websocket.OnOpen;
import jakarta.websocket.Session;
import jakarta.websocket.server.ServerEndpoint;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.socket.server.standard.ServerEndpointExporter;

// Nothing here knows about Veilgate: the filter restores each tunnelled request
// before it reaches the controller.
@SpringBootApplication
@RestController
public class QuickstartApplication {

    public static void main(String[] args) {
        SpringApplication.run(QuickstartApplication.class, args);
    }

    @GetMapping("/api/hello")
    public Map<String, String> hello(@RequestParam(defaultValue = "world") String name) {
        return Map.of("message", "hello " + name);
    }

    @PostMapping("/api/secret/echo")
    public Map<String, Object> echo(@RequestBody Map<String, Object> body) {
        return Map.of("received", body);
    }

    // An ordinary multipart upload: the file arrives exactly as the browser sent it.
    @PostMapping("/api/secret/upload")
    public Map<String, Object> upload(@RequestParam("file") MultipartFile file,
            @RequestParam(defaultValue = "") String note) throws Exception {
        String sha = HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(file.getBytes()));
        return Map.of("name", String.valueOf(file.getOriginalFilename()), "size", file.getSize(), "sha256", sha, "note", note);
    }

    // An ordinary download: bytes, not JSON.
    @GetMapping(value = "/api/secret/image", produces = "image/png")
    public byte[] image() throws IOException {
        BufferedImage image = new BufferedImage(160, 96, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = image.createGraphics();
        g.setColor(new Color(0x0b0b0c));
        g.fillRect(0, 0, 160, 96);
        g.setColor(new Color(0xc5f04a));
        g.fillRect(16, 16, 64, 64);
        g.dispose();
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        ImageIO.write(image, "png", out);
        return out.toByteArray();
    }

    // An ordinary WebSocket endpoint. It is under /api/secret/**, so it is reachable only through
    // the tunnel: the client opens it with api.webSocket('/api/secret/chat').
    @ServerEndpoint("/api/secret/chat")
    public static class Chat {

        @OnOpen
        public void open(Session session) throws IOException {
            session.getBasicRemote().sendText("connected");
        }

        @OnMessage
        public void message(Session session, String text) throws IOException {
            session.getBasicRemote().sendText("echo: " + text);
        }
    }

    @Bean
    Chat chat() {
        return new Chat();
    }

    @Bean
    ServerEndpointExporter serverEndpointExporter() {
        return new ServerEndpointExporter();
    }
}
