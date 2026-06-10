package ar.edu.utn.frc.tup.piii.users.dto;

public record RecentGameResponse(
        String opponentUsername,
        String result,
        String date,
        String matchType,
        String deckName
) {
}
