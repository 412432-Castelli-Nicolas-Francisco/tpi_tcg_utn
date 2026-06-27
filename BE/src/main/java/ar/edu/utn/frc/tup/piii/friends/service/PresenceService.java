package ar.edu.utn.frc.tup.piii.friends.service;

public interface PresenceService {

    void setOnline(Long userId);

    void setOffline(Long userId);

    void renewPresence(Long userId);

    String getPresence(Long userId);
}
