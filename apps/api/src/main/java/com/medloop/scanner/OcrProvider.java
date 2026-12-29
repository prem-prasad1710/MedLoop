package com.medloop.scanner;

/** Pluggable OCR provider abstraction. Implementations assist extraction only — they never write medicine records. */
public interface OcrProvider {

    String name();

    boolean demo();

    OcrExtraction extract(byte[] content, String contentType, String filename);
}
