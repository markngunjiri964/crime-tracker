<?php
namespace App\Helpers;

class Validator
{
    private array $errors = [];

    public function required(string $field, mixed $value, string $label = ''): self
    {
        $label = $label ?: $field;
        if ($value === null || $value === '') {
            $this->errors[$field] = "$label is required";
        }
        return $this;
    }

    public function string(string $field, mixed $value, int $min = 1, int $max = 255, string $label = ''): self
    {
        $label = $label ?: $field;
        if (!is_string($value)) {
            $this->errors[$field] = "$label must be a string";
            return $this;
        }
        if (strlen($value) < $min) $this->errors[$field] = "$label must be at least $min characters";
        if (strlen($value) > $max) $this->errors[$field] = "$label must not exceed $max characters";
        return $this;
    }

    public function email(string $field, mixed $value, string $label = ''): self
    {
        $label = $label ?: $field;
        if ($value && !filter_var($value, FILTER_VALIDATE_EMAIL)) {
            $this->errors[$field] = "$label must be a valid email address";
        }
        return $this;
    }

    public function phone(string $field, mixed $value, string $label = ''): self
    {
        $label = $label ?: $field;
        if ($value && !preg_match('/^(\+?254|0)[17]\d{8}$/', $value)) {
            $this->errors[$field] = "$label must be a valid Kenyan phone number";
        }
        return $this;
    }

    public function idNumber(string $field, mixed $value, string $label = ''): self
    {
        $label = $label ?: $field;
        if ($value && !preg_match('/^\d{6,10}$/', $value) && !preg_match('/^[A-Z]{2}\d{4,8}$/', $value)) {
            $this->errors[$field] = "$label must be 6-10 digits or a 2-letter staff code + digits";
        }
        return $this;
    }

    public function in(string $field, mixed $value, array $allowed, string $label = ''): self
    {
        $label = $label ?: $field;
        if ($value && !in_array($value, $allowed, true)) {
            $this->errors[$field] = "$label must be one of: " . implode(', ', $allowed);
        }
        return $this;
    }

    public function integer(string $field, mixed $value, string $label = ''): self
    {
        $label = $label ?: $field;
        if ($value !== null && $value !== '' && !filter_var($value, FILTER_VALIDATE_INT)) {
            $this->errors[$field] = "$label must be an integer";
        }
        return $this;
    }

    public function float(string $field, mixed $value, string $label = ''): self
    {
        $label = $label ?: $field;
        if ($value !== null && $value !== '' && !is_numeric($value)) {
            $this->errors[$field] = "$label must be a number";
        }
        return $this;
    }

    public function maxLength(string $field, mixed $value, int $max, string $label = ''): self
    {
        $label = $label ?: $field;
        if (is_string($value) && strlen($value) > $max) {
            $this->errors[$field] = "$label must not exceed $max characters";
        }
        return $this;
    }

    public function hasErrors(): bool
    {
        return !empty($this->errors);
    }

    public function getErrors(): array
    {
        return $this->errors;
    }

    public function firstError(): string
    {
        return reset($this->errors) ?: '';
    }
}
