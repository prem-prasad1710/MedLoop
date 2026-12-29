package com.medloop.auth;

import com.medloop.users.UserDtos.UserDto;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public final class AuthDtos {

    private AuthDtos() {
    }

    public record RegisterRequest(
            @NotBlank(message = "Full name is required")
            @Size(min = 2, max = 80, message = "Name must be between 2 and 80 characters") String fullName,
            @NotBlank(message = "Email is required")
            @Email(message = "Enter a valid email") String email,
            @NotBlank(message = "Mobile number is required")
            @Pattern(regexp = "^[6-9]\\d{9}$", message = "Enter a valid 10-digit Indian mobile number") String phone,
            @NotBlank(message = "Password is required")
            @Pattern(regexp = "^(?=.*[A-Za-z])(?=.*\\d).{8,72}$",
                    message = "Password must be 8+ characters with at least one letter and one number") String password
    ) {
    }

    public record LoginRequest(
            @NotBlank(message = "Email is required") @Email(message = "Enter a valid email") String email,
            @NotBlank(message = "Password is required") String password
    ) {
    }

    public record RefreshRequest(@NotBlank(message = "Refresh token is required") String refreshToken) {
    }

    public record LogoutRequest(@NotBlank(message = "Refresh token is required") String refreshToken) {
    }

    public record VerifyOtpRequest(
            @NotBlank(message = "Mobile number is required")
            @Pattern(regexp = "^[6-9]\\d{9}$", message = "Enter a valid 10-digit Indian mobile number") String phone,
            @NotBlank(message = "OTP is required")
            @Pattern(regexp = "^\\d{6}$", message = "Enter the 6-digit OTP") String code
    ) {
    }

    public record ResendOtpRequest(
            @NotBlank(message = "Mobile number is required")
            @Pattern(regexp = "^[6-9]\\d{9}$", message = "Enter a valid 10-digit Indian mobile number") String phone
    ) {
    }

    public record AuthResponse(String accessToken, String refreshToken, String tokenType, long expiresIn,
                               UserDto user, String devOtp) {
    }

    public record OtpSentResponse(boolean sent, String devCode) {
    }

    public record VerifyResponse(boolean verified) {
    }
}
