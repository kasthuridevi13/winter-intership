import { useEffect } from "react";

function Effect() {

    useEffect(() => {
        console.log("hi frrom useEffect")
        const timer = setInterval(() => {
            console.log("HELLO student")
        }, 1000);
        return () => {
            clearInterval(timer);
            console.log("Timer stopped")
        }
    }, [])


    return (
        <>
            <h1>Timer console</h1>
            <h1>hi</h1>

        </>
    );
}
export default Effect;
