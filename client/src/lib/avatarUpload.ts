// Note: authManager removed - Better Auth handles authentication

export interface AvatarUploadResult {
  success: boolean
  url?: string
  error?: string
}

export interface AvatarUploadOptions {
  file: File
  onProgress?: (progress: number) => void
}

/**
 * Upload avatar to server
 */
export const uploadAvatar = async (options: AvatarUploadOptions): Promise<AvatarUploadResult> => {
  const { file } = options

  try {
    const validation = validateAvatarFile(file)
    if (!validation.valid) return { success: false, error: validation.error }

    // Create form data for upload
    const formData = new FormData()
    formData.append('file', file)

    // Better Auth handles authentication via cookies
    // No need to manually get tokens

    // Upload to backend endpoint
    const response = await fetch('/api/user/avatar', {
      method: 'POST',
      body: formData,
      credentials: 'include', // Include cookies for authentication
    })

    if (!response.ok) {
      console.error('Avatar upload failed:', response.status, response.statusText)
      const errorData = await response.json().catch(() => ({}))
      console.error('Error details:', errorData)
      return { 
        success: false, 
        error: errorData.error || errorData.message || `Upload failed: ${response.status} ${response.statusText}`
      }
    }

    const result = await response.json()
    
    if (result.success) {
      return { 
        success: true, 
        url: result.url 
      }
    } else {
      return { 
        success: false, 
        error: result.message || 'Upload failed' 
      }
    }

  } catch (error) {
    console.error('Avatar upload error:', error)
    return { 
      success: false, 
      error: error instanceof Error ? error.message : 'Upload failed' 
    }
  }
}

/**
 * Delete avatar from server
 */
export const deleteAvatar = async (): Promise<AvatarUploadResult> => {
  try {
    // Better Auth handles authentication via cookies
    const response = await fetch('/api/user/avatar', {
      method: 'DELETE',
      credentials: 'include', // Include cookies for authentication
    })

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}))
      return { 
        success: false, 
        error: errorData.error || errorData.message || `Deletion failed: ${response.status} ${response.statusText}`
      }
    }

    const result = await response.json()
    
    if (result.success) {
      return { 
        success: true
      }
    } else {
      return { 
        success: false, 
        error: result.error || 'Deletion failed' 
      }
    }

  } catch (error) {
    console.error('Avatar deletion error:', error)
    return { 
      success: false, 
      error: error instanceof Error ? error.message : 'Deletion failed' 
    }
  }
}

/**
 * Get user initials from email or name
 */
export const getUserInitials = (text: string): string => {
  if (!text) return '?'
  
  // Extract initials from email (before @) or name
  const cleanText = text.split('@')[0] // Remove domain from email
  const words = cleanText.split(/[\s._-]+/).filter(word => word.length > 0)
  
  if (words.length === 0) return '?'
  if (words.length === 1) return words[0].charAt(0).toUpperCase()
  
  return (words[0].charAt(0) + words[words.length - 1].charAt(0)).toUpperCase()
}

/**
 * Validate avatar file
 */
export const validateAvatarFile = (file: File): { valid: boolean; error?: string } => {
  // Check file type
  const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp']
  if (!allowedTypes.includes(file.type)) {
    return { 
      valid: false, 
      error: 'Invalid file type. Please upload a JPEG, PNG, or WebP image.' 
    }
  }

  // Check file size (max 5MB)
  const maxSize = 5 * 1024 * 1024 // 5MB
  if (file.size > maxSize) {
    return { 
      valid: false, 
      error: 'File size too large. Please upload an image smaller than 5MB.' 
    }
  }

  return { valid: true }
}