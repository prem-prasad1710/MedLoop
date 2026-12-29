package com.medloop.auth;

import com.medloop.auth.AuthDtos.AuthResponse;
import com.medloop.auth.AuthDtos.LoginRequest;
import com.medloop.auth.AuthDtos.LogoutRequest;
import com.medloop.auth.AuthDtos.OtpSentResponse;
import com.medloop.auth.AuthDtos.RefreshRequest;
import com.medloop.auth.AuthDtos.RegisterRequest;
import com.medloop.auth.AuthDtos.ResendOtpRequest;
import com.medloop.auth.AuthDtos.VerifyOtpRequest;
import com.medloop.auth.AuthDtos.VerifyResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    public AuthResponse register(@Valid @RequestBody RegisterRequest request) {
        return authService.register(request);
    }

    @PostMapping("/login")
    public AuthResponse login(@Valid @RequestBody LoginRequest request) {
        return authService.login(request);
    }

    @PostMapping("/refresh")
    public AuthResponse refresh(@Valid @RequestBody RefreshRequest request) {
        return authService.refresh(request.refreshToken());
    }

    @PostMapping("/logout")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void logout(@Valid @RequestBody LogoutRequest request) {
        authService.logout(request.refreshToken());
    }

    @PostMapping("/verify-otp")
    public VerifyResponse verifyOtp(@Valid @RequestBody VerifyOtpRequest request) {
        return new VerifyResponse(authService.verifyOtp(request));
    }

    @PostMapping("/resend-otp")
    public OtpSentResponse resendOtp(@Valid @RequestBody ResendOtpRequest request) {
        return authService.resendOtp(request);
    }
}
