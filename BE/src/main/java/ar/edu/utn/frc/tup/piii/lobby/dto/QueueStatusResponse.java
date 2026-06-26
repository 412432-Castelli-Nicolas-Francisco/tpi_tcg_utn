package ar.edu.utn.frc.tup.piii.lobby.dto;

public record QueueStatusResponse(
    boolean queued,
    int position,
    int secondsWaiting,
    Long gameId,
    boolean matched,
    String opponentUsername,
    Integer opponentRating,
    String opponentLeague
) {}
