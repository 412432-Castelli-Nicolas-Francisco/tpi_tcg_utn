package ar.edu.utn.frc.tup.piii.auth.dto;

/**
 * Cuerpo del heartbeat de presencia. {@code state} es {@code "active"} o {@code "away"};
 * cualquier otro valor (o ausencia) se trata como {@code "active"}.
 */
public record HeartbeatRequest(String state) {}
