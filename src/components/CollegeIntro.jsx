import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import "./CollegeIntro.css";

const INTRO_TOTAL_MS = 5000;
const EXIT_MS = 700;
const REDUCED_TOTAL_MS = 1400;
const REDUCED_EXIT_MS = 200;

const CollegeIntro = ({ onComplete }) => {
  const reduceMotion = useReducedMotion();
  const [visible, setVisible] = useState(true);
  const logoSrc = `${import.meta.env.BASE_URL}college-logo.png`;

  useEffect(() => {
    const totalMs = reduceMotion ? REDUCED_TOTAL_MS : INTRO_TOTAL_MS;
    const exitMs = reduceMotion ? REDUCED_EXIT_MS : EXIT_MS;
    const holdMs = Math.max(0, totalMs - exitMs);

    const timer = window.setTimeout(() => {
      setVisible(false);
    }, holdMs);

    return () => window.clearTimeout(timer);
  }, [reduceMotion]);

  return (
    <AnimatePresence onExitComplete={onComplete}>
      {visible && (
        <motion.div
          className="college-intro"
          role="dialog"
          aria-label="College introduction"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{
            duration: reduceMotion ? REDUCED_EXIT_MS / 1000 : EXIT_MS / 1000,
            ease: "easeInOut",
          }}
        >
          <div className="college-intro__bg" aria-hidden="true">
            <div className="college-intro__wash" />
            <div className="college-intro__grid" />
            <div className="college-intro__particle college-intro__particle--a" />
            <div className="college-intro__particle college-intro__particle--b" />
            <div className="college-intro__particle college-intro__particle--c" />
          </div>

          <div className="college-intro__content">
            <motion.div
              className="college-intro__emblem-wrap"
              initial={reduceMotion ? false : { opacity: 0, scale: 0.84 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{
                duration: reduceMotion ? 0.2 : 1,
                ease: [0.22, 1, 0.36, 1],
              }}
            >
              <div className="college-intro__ring college-intro__ring--outer" aria-hidden="true" />
              <div className="college-intro__ring college-intro__ring--inner" aria-hidden="true" />
              <div className="college-intro__halo" aria-hidden="true" />
              <div className="college-intro__emblem-frame">
                <img
                  src={logoSrc}
                  alt="Kamaraj College emblem"
                  className="college-intro__emblem"
                  draggable="false"
                />
              </div>
            </motion.div>

            <motion.p
              className="college-intro__eyebrow"
              initial={reduceMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: reduceMotion ? 0 : 0.7, duration: 0.6 }}
            >
              Smart Campus Management
            </motion.p>

            <motion.h1
              className="college-intro__title"
              initial={
                reduceMotion
                  ? false
                  : { opacity: 0, y: 16, letterSpacing: "0.06em" }
              }
              animate={{ opacity: 1, y: 0, letterSpacing: "0.01em" }}
              transition={{
                delay: reduceMotion ? 0 : 1,
                duration: 0.85,
                ease: "easeOut",
              }}
            >
              Kamaraj College <span>(Autonomous), Thoothukudi</span>
            </motion.h1>

            <motion.p
              className="college-intro__welcome"
              initial={reduceMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: reduceMotion ? 0 : 1.8, duration: 0.75 }}
            >
              Welcome to Kamaraj college ERP – Your Smart Campus Management System.
            </motion.p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default CollegeIntro;
