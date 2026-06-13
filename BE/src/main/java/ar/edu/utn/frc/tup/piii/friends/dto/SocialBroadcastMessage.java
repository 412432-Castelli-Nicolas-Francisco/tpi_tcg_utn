package ar.edu.utn.frc.tup.piii.friends.dto;

import com.fasterxml.jackson.databind.JsonNode;

import java.util.List;

public record SocialBroadcastMessage(
        JsonNode notification,
        List<Long> recipientUserIds
) {}
