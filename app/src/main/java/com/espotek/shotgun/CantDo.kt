package com.espotek.shotgun

import java.io.IOException

/** Something that was asked for and couldn't be done. [message] is shown and said to the driver as it is. */
class CantDo(override val message: String, cause: Throwable? = null) : IOException(message, cause)
