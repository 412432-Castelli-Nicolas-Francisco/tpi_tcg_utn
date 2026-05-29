package ar.edu.utn.frc.tup.piii.shared.exception;

public class EmailCodeExpiredException extends RuntimeException {
    public EmailCodeExpiredException(String message) {
        super(message);
    }
}
