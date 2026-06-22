package ar.edu.utn.frc.tup.piii.world.dto;

public record WorldLobbyStatusResponse(
        String lobbyId,
        int activePlayers,
        int maxPlayers,
        boolean full
) {}
