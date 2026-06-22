package ar.edu.utn.frc.tup.piii.world.dto;

public record WorldPositionEvent(
        String type,
        String username,
        float x,
        float y,
        float z,
        float heading,
        String trainerModel,
        long timestamp
) {
    public static WorldPositionEvent of(String username, float x, float y, float z,
                                        float heading, String trainerModel) {
        return new WorldPositionEvent("WORLD_POSITION", username, x, y, z, heading,
                trainerModel, System.currentTimeMillis());
    }
}
