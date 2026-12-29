package com.medloop.auth;

import com.medloop.auth.AuthDtos.AuthResponse;
import com.medloop.auth.AuthDtos.LoginRequest;
import com.medloop.auth.AuthDtos.OtpSentResponse;
import com.medloop.auth.AuthDtos.RegisterRequest;
import com.medloop.auth.AuthDtos.ResendOtpRequest;
import com.medloop.auth.AuthDtos.VerifyOtpRequest;
import com.medloop.common.ApiException;
import com.medloop.config.AppProperties;
import com.medloop.households.HouseholdService;
import com.medloop.security.Hashing;
import com.medloop.security.JwtService;
import com.medloop.security.UserPrincipal;
import com.medloop.users.Role;
import com.medloop.users.User;
import com.medloop.users.UserDtos.UserDto;
import com.medloop.users.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.Date;
import java.util.Set;

@Service
public class AuthService {

    private static final Duration OTP_VALIDITY = Duration.ofMinutes(10);
    private static final int MAX_OTP_ATTEMPTS = 5;

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final RefreshTokenRepository refreshTokenRepository;
    private final OtpCodeRepository otpCodeRepository;
    private final SmsProvider smsProvider;
    private final HouseholdService householdService;
    private final AppProperties properties;
    private final SecureRandom random = new SecureRandom();

    public AuthService(UserRepository userRepository, PasswordEncoder passwordEncoder, JwtService jwtService,
                       RefreshTokenRepository refreshTokenRepository, OtpCodeRepository otpCodeRepository,
                       SmsProvider smsProvider, HouseholdService householdService, AppProperties properties) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.refreshTokenRepository = refreshTokenRepository;
        this.otpCodeRepository = otpCodeRepository;
        this.smsProvider = smsProvider;
        this.householdService = householdService;
        this.properties = properties;
    }

    public AuthResponse register(RegisterRequest request) {
        String email = request.email().trim().toLowerCase();
        String phone = request.phone().trim();
        if (userRepository.existsByEmailIgnoreCase(email)) {
            throw ApiException.conflict("EMAIL_IN_USE", "An account with this email already exists");
        }
        if (userRepository.existsByPhone(phone)) {
            throw ApiException.conflict("PHONE_IN_USE", "An account with this mobile number already exists");
        }
        User user = new User();
        user.setFullName(request.fullName().trim());
        user.setEmail(email);
        user.setPhone(phone);
        user.setPasswordHash(passwordEncoder.encode(request.password()));
        // Self-registration only ever creates a consumer account. Partner roles are granted by an admin after verification.
        user.setRoles(new java.util.HashSet<>(Set.of(Role.CONSUMER)));
        user.setPhoneVerified(false);
        user.setEnabled(true);
        user = userRepository.save(user);

        householdService.createPersonalHousehold(user);
        householdService.activatePendingInvites(user);

        String otp = issueOtp(phone);
        return issueTokens(user, properties.isDemoMode() ? otp : null);
    }

    public AuthResponse login(LoginRequest request) {
        User user = userRepository.findByEmailIgnoreCase(request.email().trim())
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS",
                        "Invalid email or password"));
        if (!passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS", "Invalid email or password");
        }
        if (!user.isEnabled()) {
            throw ApiException.forbidden("This account has been disabled. Contact support for help.");
        }
        return issueTokens(user, null);
    }

    public AuthResponse refresh(String rawRefreshToken) {
        RefreshToken token = refreshTokenRepository.findByTokenHash(Hashing.sha256Hex(rawRefreshToken))
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_REFRESH_TOKEN",
                        "Session expired. Please sign in again."));
        if (token.isRevoked() || token.getExpiresAt().before(new Date())) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_REFRESH_TOKEN",
                    "Session expired. Please sign in again.");
        }
        User user = userRepository.findById(token.getUserId())
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_REFRESH_TOKEN",
                        "Session expired. Please sign in again."));
        if (!user.isEnabled()) {
            throw ApiException.forbidden("This account has been disabled. Contact support for help.");
        }
        // Rotation: revoke the used token and issue a fresh pair.
        token.setRevoked(true);
        refreshTokenRepository.save(token);
        return issueTokens(user, null);
    }

    public void logout(String rawRefreshToken) {
        refreshTokenRepository.findByTokenHash(Hashing.sha256Hex(rawRefreshToken)).ifPresent(token -> {
            token.setRevoked(true);
            refreshTokenRepository.save(token);
        });
    }

    public boolean verifyOtp(VerifyOtpRequest request) {
        OtpCode otp = otpCodeRepository.findFirstByPhoneAndConsumedFalseOrderByCreatedAtDesc(request.phone().trim())
                .orElseThrow(() -> ApiException.badRequest("INVALID_OTP", "That code is not valid. Request a new OTP."));
        if (otp.getExpiresAt().before(new Date())) {
            throw ApiException.badRequest("OTP_EXPIRED", "This code has expired. Request a new OTP.");
        }
        if (otp.getAttempts() >= MAX_OTP_ATTEMPTS) {
            throw ApiException.badRequest("OTP_ATTEMPTS_EXCEEDED", "Too many incorrect attempts. Request a new OTP.");
        }
        if (!Hashing.constantTimeEquals(otp.getCodeHash(), Hashing.sha256Hex(request.code().trim()))) {
            otp.setAttempts(otp.getAttempts() + 1);
            otpCodeRepository.save(otp);
            throw ApiException.badRequest("INVALID_OTP", "That code is not valid. Please check and try again.");
        }
        otp.setConsumed(true);
        otpCodeRepository.save(otp);
        userRepository.findByPhone(request.phone().trim()).ifPresent(user -> {
            user.setPhoneVerified(true);
            userRepository.save(user);
        });
        return true;
    }

    public OtpSentResponse resendOtp(ResendOtpRequest request) {
        String phone = request.phone().trim();
        if (userRepository.findByPhone(phone).isEmpty()) {
            // Do not reveal whether a number is registered.
            return new OtpSentResponse(true, null);
        }
        String otp = issueOtp(phone);
        return new OtpSentResponse(true, properties.isDemoMode() ? otp : null);
    }

    private String issueOtp(String phone) {
        otpCodeRepository.deleteByPhone(phone);
        String code = String.format("%06d", random.nextInt(1_000_000));
        OtpCode otp = new OtpCode();
        otp.setPhone(phone);
        otp.setCodeHash(Hashing.sha256Hex(code));
        otp.setExpiresAt(Date.from(Instant.now().plus(OTP_VALIDITY)));
        otpCodeRepository.save(otp);
        smsProvider.sendOtp(phone, code);
        return code;
    }

    private AuthResponse issueTokens(User user, String devOtp) {
        UserPrincipal principal = UserPrincipal.from(user);
        String accessToken = jwtService.generateAccessToken(principal);
        String refreshToken = newRefreshToken();

        RefreshToken doc = new RefreshToken();
        doc.setUserId(user.getId());
        doc.setTokenHash(Hashing.sha256Hex(refreshToken));
        doc.setExpiresAt(Date.from(Instant.now().plus(Duration.ofDays(properties.getRefreshTokenDays()))));
        refreshTokenRepository.save(doc);

        return new AuthResponse(accessToken, refreshToken, "Bearer", jwtService.accessTokenSeconds(),
                UserDto.from(user), devOtp);
    }

    private String newRefreshToken() {
        byte[] bytes = new byte[48];
        random.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }
}
