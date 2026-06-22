package ar.edu.utn.frc.tup.piii.world.dto;

public record WorldChatEvent(
        String type,
        String username,
        String content,
        long timestamp
) {
    public static WorldChatEvent of(String username, String content) {
        return new WorldChatEvent("WORLD_CHAT", username, content, System.currentTimeMillis());
    }
}
