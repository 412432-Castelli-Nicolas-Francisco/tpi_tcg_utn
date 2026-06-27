package ar.edu.utn.frc.tup.piii.shared.exception;

public class SessionDisplacedException extends RuntimeException {
    public SessionDisplacedException() {
        super("Tu sesión fue cerrada porque iniciaste sesión desde otro dispositivo.");
    }
}
