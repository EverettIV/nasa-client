import React from "react";
import Head from "next/head";
import Scroll from "../components/Scroll";

const Apod = () => {
  return (
    <div className="Apod">
      <Head>
        <title>APOD Feed · NASA Client</title>
      </Head>
      <Scroll />
    </div>
  );
};

export default Apod;
