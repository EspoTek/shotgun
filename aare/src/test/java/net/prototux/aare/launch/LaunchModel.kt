package net.prototux.aare.launch

/** Keeps a [LaunchState] as [AppView] does. */
internal class LaunchModel {
    private var current = LaunchState()
    val started get() = current.started
    val phase get() = current.phase
    val failure get() = current.failure

    @Synchronized
    fun send(event: LaunchEvent): List<LaunchEffect> {
        val (next, effects) = current.on(event)
        current = next
        return effects
    }

    @Synchronized
    fun show(): Int {
        send(LaunchEvent.SurfaceShown)
        return current.surface
    }
}
